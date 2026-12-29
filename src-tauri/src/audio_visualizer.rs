use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tauri::{AppHandle, Emitter};

pub struct AudioVisualizer {
    running: Arc<AtomicBool>,
}

impl AudioVisualizer {
    pub fn new() -> Self {
        Self {
            running: Arc::new(AtomicBool::new(false)),
        }
    }

    pub fn start(&self, app: AppHandle) {
        if self.running.swap(true, Ordering::SeqCst) {
            return; // Already running
        }

        let is_running = self.running.clone();

        #[cfg(target_os = "windows")]
        {
            std::thread::spawn(move || {
                use windows::Win32::Media::Audio::{
                    eMultimedia, eRender, AUDCLNT_BUFFERFLAGS_SILENT,
                    AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK,
                    IAudioCaptureClient, IAudioClient, IMMDeviceEnumerator,
                    MMDeviceEnumerator,
                };
                use windows::Win32::System::Com::{
                    CoCreateInstance, CoInitializeEx, CLSCTX_ALL, COINIT_MULTITHREADED,
                };

                let _ = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) };

                let mut sample_ring: Vec<f32> = vec![0.0; 512];
                let mut ring_pos = 0usize;
                let mut smoothed = [0.0f32; 3];
                let mut silence_count = 0u32;
                let mut was_silent = false;

                'outer: loop {
                    if !is_running.load(Ordering::Relaxed) {
                        break;
                    }

                    // Attempt to initialize WASAPI loopback capture
                    unsafe {
                        let enumerator: IMMDeviceEnumerator = match CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL) {
                            Ok(e) => e,
                            Err(_) => {
                                std::thread::sleep(std::time::Duration::from_secs(1));
                                continue 'outer;
                            }
                        };

                        let device = match enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia) {
                            Ok(d) => d,
                            Err(_) => {
                                std::thread::sleep(std::time::Duration::from_secs(1));
                                continue 'outer;
                            }
                        };

                        let client: IAudioClient = match device.Activate(CLSCTX_ALL, None) {
                            Ok(c) => c,
                            Err(_) => {
                                std::thread::sleep(std::time::Duration::from_secs(1));
                                continue 'outer;
                            }
                        };

                        let mix_format_ptr = match client.GetMixFormat() {
                            Ok(f) => f,
                            Err(_) => {
                                std::thread::sleep(std::time::Duration::from_secs(1));
                                continue 'outer;
                            }
                        };

                        let wfx = &*mix_format_ptr;
                        let channels = wfx.nChannels as usize;
                        let sample_rate = wfx.nSamplesPerSec as f32;
                        let is_float = wfx.wBitsPerSample == 32;

                        // 100ns units: 10_000_000 = 1 second
                        if client.Initialize(
                            AUDCLNT_SHAREMODE_SHARED,
                            AUDCLNT_STREAMFLAGS_LOOPBACK,
                            10_000_000,
                            0,
                            mix_format_ptr,
                            None,
                        ).is_err() {
                            std::thread::sleep(std::time::Duration::from_secs(1));
                            continue 'outer;
                        }

                        let capture: IAudioCaptureClient = match client.GetService() {
                            Ok(c) => c,
                            Err(_) => {
                                std::thread::sleep(std::time::Duration::from_secs(1));
                                continue 'outer;
                            }
                        };

                        if client.Start().is_err() {
                            std::thread::sleep(std::time::Duration::from_secs(1));
                            continue 'outer;
                        }

                        while is_running.load(Ordering::Relaxed) {
                            let loop_start = std::time::Instant::now();
                            let mut device_error = false;

                            let mut packets_read = 0u32;

                            // Read available audio packets
                            loop {
                                match capture.GetNextPacketSize() {
                                    Ok(0) => break,
                                    Ok(_packet_size) => {
                                        packets_read += 1;
                                        let mut p_data = std::ptr::null_mut();
                                        let mut num_frames = 0u32;
                                        let mut flags = 0u32;

                                        if capture.GetBuffer(&mut p_data, &mut num_frames, &mut flags, None, None).is_ok() {
                                            if (flags & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32) != 0 || p_data.is_null() {
                                                for _ in 0..num_frames {
                                                    sample_ring[ring_pos] = 0.0;
                                                    ring_pos = (ring_pos + 1) % 512;
                                                }
                                            } else if is_float && channels > 0 {
                                                let float_slice = std::slice::from_raw_parts(p_data as *const f32, (num_frames as usize) * channels);
                                                for f in 0..num_frames as usize {
                                                    let mut mono = 0.0f32;
                                                    for c in 0..channels {
                                                        mono += float_slice[f * channels + c];
                                                    }
                                                    mono /= channels as f32;
                                                    sample_ring[ring_pos] = mono;
                                                    ring_pos = (ring_pos + 1) % 512;
                                                }
                                            } else if channels > 0 {
                                                // 16-bit PCM fallback
                                                let pcm_slice = std::slice::from_raw_parts(p_data as *const i16, (num_frames as usize) * channels);
                                                for f in 0..num_frames as usize {
                                                    let mut mono = 0.0f32;
                                                    for c in 0..channels {
                                                        mono += pcm_slice[f * channels + c] as f32 / 32768.0;
                                                    }
                                                    mono /= channels as f32;
                                                    sample_ring[ring_pos] = mono;
                                                    ring_pos = (ring_pos + 1) % 512;
                                                }
                                            }
                                            let _ = capture.ReleaseBuffer(num_frames);
                                        } else {
                                            device_error = true;
                                            break;
                                        }
                                    }
                                    Err(_) => {
                                        device_error = true;
                                        break;
                                    }
                                }
                            }

                            if device_error {
                                // Endpoint was disconnected, switched, or invalidated. Reconnect in outer loop.
                                sample_ring.fill(0.0);
                                smoothed = [0.0, 0.0, 0.0];
                                let _ = app.emit("audio-visualizer", &[0u8, 0u8, 0u8]);
                                let _ = app.emit("audio-active-changed", false);
                                std::thread::sleep(std::time::Duration::from_millis(400));
                                break;
                            }

                            if packets_read == 0 {
                                // In WASAPI loopback, 0 packets means absolute system silence (no render stream active)
                                sample_ring.fill(0.0);
                                smoothed[0] *= 0.5;
                                smoothed[1] *= 0.5;
                                smoothed[2] *= 0.5;
                                silence_count += 1;
                                if silence_count >= 2 {
                                    if !was_silent {
                                        was_silent = true;
                                        smoothed = [0.0, 0.0, 0.0];
                                        let _ = app.emit("audio-visualizer", &[0u8, 0u8, 0u8]);
                                        let _ = app.emit("audio-active-changed", false);
                                    }
                                    std::thread::sleep(std::time::Duration::from_millis(60));
                                    continue;
                                }
                            }

                            // Assemble contiguous 512-sample buffer from circular ring
                            let mut samples = [0.0f32; 512];
                            for i in 0..512 {
                                samples[i] = sample_ring[(ring_pos + i) % 512];
                            }

                            // Check RMS signal energy to detect silence
                            let mut sum_sq = 0.0f32;
                            for &s in &samples {
                                sum_sq += s * s;
                            }
                            let rms = (sum_sq / 512.0).sqrt();

                            if rms < 0.0005 {
                                silence_count += 1;
                                if silence_count >= 3 {
                                    if !was_silent {
                                        was_silent = true;
                                        smoothed = [0.0, 0.0, 0.0];
                                        let _ = app.emit("audio-visualizer", &[0u8, 0u8, 0u8]);
                                        let _ = app.emit("audio-active-changed", false);
                                    }
                                    // Sleep during silence to conserve CPU (< 0.5% CPU target)
                                    std::thread::sleep(std::time::Duration::from_millis(80));
                                    continue;
                                }
                            } else {
                                silence_count = 0;
                                if was_silent {
                                    was_silent = false;
                                    let _ = app.emit("audio-active-changed", true);
                                }
                            }

                            // 512-point FFT computation
                            let mut magnitudes = [0.0f32; 256];
                            compute_fft_512(&samples, &mut magnitudes);

                            // Extract energy in 3 frequency bands:
                            // Bin width = sample_rate / 512 (typically 48000 / 512 ≈ 93.75 Hz)
                            let bin_hz = if sample_rate > 0.0 { sample_rate / 512.0 } else { 93.75 };

                            // Band 1: Bass (20–250 Hz)
                            let b1_start = ((20.0 / bin_hz) as usize).max(1);
                            let b1_end = ((250.0 / bin_hz) as usize).min(255).max(b1_start + 1);
                            let mut bass_sum = 0.0f32;
                            for &m in &magnitudes[b1_start..=b1_end] {
                                bass_sum += m * m;
                            }
                            let bass_val = (bass_sum / (b1_end - b1_start + 1) as f32).sqrt() * 12.0;

                            // Band 2: Mids/Vocals (250–4000 Hz)
                            let b2_start = b1_end + 1;
                            let b2_end = ((4000.0 / bin_hz) as usize).min(255).max(b2_start + 1);
                            let mut mids_sum = 0.0f32;
                            for &m in &magnitudes[b2_start..=b2_end] {
                                mids_sum += m * m;
                            }
                            let mids_val = (mids_sum / (b2_end - b2_start + 1) as f32).sqrt() * 18.0;

                            // Band 3: Treble (4000–16000 Hz)
                            let b3_start = b2_end + 1;
                            let b3_end = ((16000.0 / bin_hz) as usize).min(255).max(b3_start + 1);
                            let mut treble_sum = 0.0f32;
                            for &m in &magnitudes[b3_start..=b3_end] {
                                treble_sum += m * m;
                            }
                            let treble_val = (treble_sum / (b3_end - b3_start + 1) as f32).sqrt() * 26.0;

                            let raw_targets = [
                                (bass_val * 255.0).clamp(0.0, 255.0),
                                (mids_val * 255.0).clamp(0.0, 255.0),
                                (treble_val * 255.0).clamp(0.0, 255.0),
                            ];

                            // Asymmetrical Ballistic Filter: Fast attack (responsive), smooth exponential decay
                            for b in 0..3 {
                                if raw_targets[b] > smoothed[b] {
                                    smoothed[b] = smoothed[b] * 0.35 + raw_targets[b] * 0.65;
                                } else {
                                    smoothed[b] = smoothed[b] * 0.82 + raw_targets[b] * 0.18;
                                }
                            }

                            let payload = [
                                (smoothed[0].round() as u8),
                                (smoothed[1].round() as u8),
                                (smoothed[2].round() as u8),
                            ];

                            let _ = app.emit("audio-visualizer", &payload);

                            // Maintain ~30 FPS cadence (~33ms period)
                            let elapsed = loop_start.elapsed();
                            let target_frame = std::time::Duration::from_millis(33);
                            if elapsed < target_frame {
                                std::thread::sleep(target_frame - elapsed);
                            }
                        }

                        let _ = client.Stop();
                    }
                }
            });
        }
    }

    pub fn stop(&self) {
        self.running.store(false, Ordering::SeqCst);
    }
}

// 512-point Fast Fourier Transform (Cooley-Tukey Radix-2 with Hann windowing)
fn compute_fft_512(samples: &[f32; 512], magnitudes: &mut [f32; 256]) {
    let mut real = [0.0f32; 512];
    let mut imag = [0.0f32; 512];

    // Apply Hann window and bit-reversal permutation
    for i in 0..512 {
        let window = 0.5 * (1.0 - (2.0 * std::f32::consts::PI * i as f32 / 511.0).cos());
        let rev = reverse_bits_9(i as u16) as usize;
        real[rev] = samples[i] * window;
        imag[rev] = 0.0;
    }

    // Butterfly stages (9 stages for 2^9 = 512)
    let mut stage = 1usize;
    while stage < 512 {
        let step = stage * 2;
        let angle_step = -std::f32::consts::PI / stage as f32;

        for k in (0..512).step_by(step) {
            let mut angle = 0.0f32;
            for j in 0..stage {
                let cos_val = angle.cos();
                let sin_val = angle.sin();
                angle += angle_step;

                let u_idx = k + j;
                let v_idx = k + j + stage;

                let v_real = real[v_idx];
                let v_imag = imag[v_idx];

                let tr = v_real * cos_val - v_imag * sin_val;
                let ti = v_real * sin_val + v_imag * cos_val;

                real[v_idx] = real[u_idx] - tr;
                imag[v_idx] = imag[u_idx] - ti;
                real[u_idx] += tr;
                imag[u_idx] += ti;
            }
        }
        stage = step;
    }

    // Compute magnitudes for the first 256 frequency bins (Nyquist limit)
    for i in 0..256 {
        magnitudes[i] = (real[i] * real[i] + imag[i] * imag[i]).sqrt() / 256.0;
    }
}

#[inline(always)]
fn reverse_bits_9(mut val: u16) -> u16 {
    let mut result = 0u16;
    for _ in 0..9 {
        result = (result << 1) | (val & 1);
        val >>= 1;
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_reverse_bits() {
        assert_eq!(reverse_bits_9(0), 0);
        assert_eq!(reverse_bits_9(1), 256);
        assert_eq!(reverse_bits_9(256), 1);
        assert_eq!(reverse_bits_9(511), 511);
    }

    #[test]
    fn test_fft_computation() {
        let mut samples = [0.0f32; 512];
        for i in 0..512 {
            samples[i] = (2.0 * std::f32::consts::PI * 4.0 * (i as f32) / 512.0).sin();
        }
        let mut magnitudes = [0.0f32; 256];
        compute_fft_512(&samples, &mut magnitudes);
        assert!(magnitudes[4] > magnitudes[50]);
    }
}
