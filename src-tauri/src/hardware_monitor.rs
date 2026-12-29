use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HardwareTelemetry {
    pub cpu_usage: f32,
    pub cpu_temp_celsius: Option<f32>,
    pub cpu_core_temps: Vec<f32>,
    pub cpu_power_watts: Option<f32>,
    pub cpu_clock_mhz: u64,
    pub cpu_thermal_status: String, // "Normal", "Warm", "High", "Critical"
    
    pub gpu_name: String,
    pub gpu_usage: f32,
    pub gpu_temp_celsius: Option<f32>,
    pub gpu_clock_mhz: u64,
    pub gpu_power_watts: Option<f32>,
    pub gpu_mem_dedicated_bytes: u64,
    pub gpu_mem_shared_bytes: u64,
    pub gpu_mem_total_bytes: u64,
    
    pub is_msi_afterburner_connected: bool,
    pub telemetry_source: String,
}

impl Default for HardwareTelemetry {
    fn default() -> Self {
        Self {
            cpu_usage: 0.0,
            cpu_temp_celsius: None,
            cpu_core_temps: Vec::new(),
            cpu_power_watts: None,
            cpu_clock_mhz: 2400,
            cpu_thermal_status: "Normal".to_string(),
            gpu_name: "Intel(R) Iris(R) Xe Graphics".to_string(),
            gpu_usage: 0.0,
            gpu_temp_celsius: None,
            gpu_clock_mhz: 0,
            gpu_power_watts: None,
            gpu_mem_dedicated_bytes: 0,
            gpu_mem_shared_bytes: 0,
            gpu_mem_total_bytes: 0,
            is_msi_afterburner_connected: false,
            telemetry_source: "Windows Hardware Subsystem".to_string(),
        }
    }
}

pub struct HardwareMonitor;

impl HardwareMonitor {
    pub const MAHM_SIGNATURE: u32 = 0x4D41484D; // 'MAHM'
    pub const SRC_ID_GPU_TEMP: u32 = 0x00000000;
    pub const SRC_ID_GPU_CLOCK: u32 = 0x00000020;
    pub const SRC_ID_GPU_USAGE: u32 = 0x00000030;
    pub const SRC_ID_GPU_MEM_USAGE: u32 = 0x00000031;
    pub const SRC_ID_GPU_ABS_POWER: u32 = 0x00000061;
    pub const SRC_ID_GPU_REL_POWER: u32 = 0x00000060;
    pub const SRC_ID_CPU_TEMP: u32 = 0x00000080;
    pub const SRC_ID_CPU_USAGE: u32 = 0x00000090;
    pub const SRC_ID_CPU_CLOCK: u32 = 0x000000A0;
    pub const SRC_ID_CPU_POWER: u32 = 0x00000100;

    /// Attempt to read MSI Afterburner's shared memory (`MAHMSharedMemory`)
    #[cfg(target_os = "windows")]
    pub fn read_msi_afterburner() -> Option<HardwareTelemetry> {
        use windows::Win32::System::Memory::{OpenFileMappingA, MapViewOfFile, UnmapViewOfFile, FILE_MAP_READ};
        use windows::Win32::Foundation::CloseHandle;
        use windows::core::PCSTR;

        let map_name = b"MAHMSharedMemory\0";
        unsafe {
            let handle = OpenFileMappingA(FILE_MAP_READ.0, false, PCSTR(map_name.as_ptr())).ok()?;
            if handle.is_invalid() {
                return None;
            }

            let view = MapViewOfFile(handle, FILE_MAP_READ, 0, 0, 0);
            let result = if !view.Value.is_null() {
                let ptr = view.Value as *const u8;
                Self::parse_mahm_buffer(ptr)
            } else {
                None
            };

            if !view.Value.is_null() {
                let _ = UnmapViewOfFile(view);
            }
            let _ = CloseHandle(handle);

            result
        }
    }

    #[cfg(not(target_os = "windows"))]
    pub fn read_msi_afterburner() -> Option<HardwareTelemetry> {
        None
    }

    #[cfg(target_os = "windows")]
    unsafe fn parse_mahm_buffer(ptr: *const u8) -> Option<HardwareTelemetry> {
        let sig = *(ptr as *const u32);
        if sig != Self::MAHM_SIGNATURE {
            return None;
        }

        let header_size = *(ptr.add(8) as *const u32) as usize;
        let num_entries = *(ptr.add(12) as *const u32) as usize;
        let entry_size = *(ptr.add(16) as *const u32) as usize;
        let num_gpus = *(ptr.add(24) as *const u32) as usize;
        let gpu_entry_size = *(ptr.add(28) as *const u32) as usize;

        if entry_size < 1324 || header_size < 32 {
            return None;
        }

        let mut telemetry = HardwareTelemetry {
            is_msi_afterburner_connected: true,
            telemetry_source: "MSI Afterburner Hardware Monitor (Kernel Telemetry)".to_string(),
            ..Default::default()
        };

        let entries_start = ptr.add(header_size);
        for i in 0..num_entries {
            let entry_ptr = entries_start.add(i * entry_size);
            
            let name_slice = std::slice::from_raw_parts(entry_ptr, 260);
            let name_len = name_slice.iter().position(|&b| b == 0).unwrap_or(260);
            let src_name = String::from_utf8_lossy(&name_slice[..name_len]).to_string();

            let data = *(entry_ptr.add(1300) as *const f32);
            let src_id = *(entry_ptr.add(1320) as *const u32);

            if data.is_nan() || data > 100000.0 || data < -100.0 {
                continue;
            }

            let name_lower = src_name.to_lowercase();

            if src_id == Self::SRC_ID_CPU_TEMP || name_lower.contains("cpu temperature") || name_lower.starts_with("cpu temp") {
                if name_lower.contains("core") {
                    telemetry.cpu_core_temps.push(data);
                } else if telemetry.cpu_temp_celsius.is_none() {
                    telemetry.cpu_temp_celsius = Some(data);
                }
            } else if src_id == Self::SRC_ID_CPU_USAGE || name_lower == "cpu usage" {
                telemetry.cpu_usage = data;
            } else if src_id == Self::SRC_ID_CPU_CLOCK || name_lower == "cpu clock" {
                telemetry.cpu_clock_mhz = data as u64;
            } else if src_id == Self::SRC_ID_CPU_POWER || name_lower == "cpu power" {
                telemetry.cpu_power_watts = Some(data);
            } else if src_id == Self::SRC_ID_GPU_TEMP || name_lower == "gpu temperature" || name_lower.starts_with("gpu temp") {
                telemetry.gpu_temp_celsius = Some(data);
            } else if src_id == Self::SRC_ID_GPU_USAGE || name_lower == "gpu usage" {
                telemetry.gpu_usage = data;
            } else if src_id == Self::SRC_ID_GPU_CLOCK || name_lower == "core clock" || name_lower == "gpu clock" {
                telemetry.gpu_clock_mhz = data as u64;
            } else if src_id == Self::SRC_ID_GPU_MEM_USAGE || name_lower == "memory usage" {
                telemetry.gpu_mem_dedicated_bytes = (data as u64) * 1024 * 1024;
            } else if src_id == Self::SRC_ID_GPU_ABS_POWER || name_lower == "gpu power" {
                telemetry.gpu_power_watts = Some(data);
            }
        }

        if telemetry.cpu_temp_celsius.is_none() && !telemetry.cpu_core_temps.is_empty() {
            let sum: f32 = telemetry.cpu_core_temps.iter().sum();
            telemetry.cpu_temp_celsius = Some(sum / telemetry.cpu_core_temps.len() as f32);
        }

        if num_gpus > 0 && gpu_entry_size >= 260 * 5 + 4 {
            let gpu_start = entries_start.add(num_entries * entry_size);
            let dev_slice = std::slice::from_raw_parts(gpu_start.add(260 * 2), 260);
            let dev_len = dev_slice.iter().position(|&b| b == 0).unwrap_or(260);
            let dev_name = String::from_utf8_lossy(&dev_slice[..dev_len]).trim().to_string();
            if !dev_name.is_empty() {
                telemetry.gpu_name = dev_name;
            }

            let mem_amount_kb = *(gpu_start.add(260 * 5) as *const u32) as u64;
            if mem_amount_kb > 0 {
                telemetry.gpu_mem_total_bytes = mem_amount_kb * 1024;
            }
        }

        Self::apply_thermal_status(&mut telemetry);
        Some(telemetry)
    }

    /// Read primary GPU specs (e.g. Intel Iris Xe Graphics) via DirectX Graphics Infrastructure (DXGI)
    #[cfg(target_os = "windows")]
    pub fn query_dxgi_gpu() -> (String, u64, u64) {
        use windows::Win32::Graphics::Dxgi::{CreateDXGIFactory1, IDXGIFactory1};

        unsafe {
            if let Ok(factory) = CreateDXGIFactory1::<IDXGIFactory1>() {
                let mut index = 0;
                while let Ok(adapter) = factory.EnumAdapters1(index) {
                    if let Ok(desc) = adapter.GetDesc1() {
                        // Skip Microsoft Basic Render Driver software adapter (flag 2 = DXGI_ADAPTER_FLAG_SOFTWARE)
                        if (desc.Flags & 2) == 0 {
                            let end_pos = desc.Description.iter().position(|&c| c == 0).unwrap_or(desc.Description.len());
                            let name = String::from_utf16_lossy(&desc.Description[..end_pos]).trim().to_string();
                            let dedicated = desc.DedicatedVideoMemory as u64;
                            let shared = desc.SharedSystemMemory as u64;
                            return (name, dedicated, shared);
                        }
                    }
                    index += 1;
                }
            }
        }

        ("Intel(R) Iris(R) Xe Graphics".to_string(), 128 * 1024 * 1024, 8 * 1024 * 1024 * 1024)
    }

    #[cfg(not(target_os = "windows"))]
    pub fn query_dxgi_gpu() -> (String, u64, u64) {
        ("Standard GPU".to_string(), 0, 0)
    }

    /// Query Windows Display Brightness (0-100%) via WMI WmiMonitorBrightness (Cached with 4s throttle to protect ACPI EC)
    #[cfg(target_os = "windows")]
    pub fn query_brightness() -> Option<u8> {
        use std::sync::Mutex;
        use std::time::{Duration, Instant};

        static BRIGHTNESS_CACHE: Mutex<Option<(Instant, u8)>> = Mutex::new(None);
        if let Ok(guard) = BRIGHTNESS_CACHE.lock() {
            if let Some((time, cached_val)) = *guard {
                if time.elapsed() < Duration::from_millis(4000) {
                    return Some(cached_val);
                }
            }
        }

        use windows::Win32::System::Com::{
            CoCreateInstance, CoInitializeEx, CoSetProxyBlanket,
            CLSCTX_INPROC_SERVER, COINIT_MULTITHREADED,
            RPC_C_AUTHN_LEVEL_CALL, RPC_C_IMP_LEVEL_IMPERSONATE, EOAC_NONE,
        };
        use windows::Win32::System::Wmi::{
            IWbemLocator, WbemLocator, WBEM_FLAG_FORWARD_ONLY, WBEM_FLAG_RETURN_IMMEDIATELY,
        };
        use windows::core::BSTR;

        unsafe {
            let _ = CoInitializeEx(None, COINIT_MULTITHREADED);
            let locator: IWbemLocator = CoCreateInstance(&WbemLocator, None, CLSCTX_INPROC_SERVER).ok()?;
            let namespace = BSTR::from("root\\wmi");
            let services = locator.ConnectServer(&namespace, None, None, None, 0, None, None).ok()?;

            let _ = CoSetProxyBlanket(
                &services,
                10, // RPC_C_AUTHN_WINNT
                0,  // RPC_C_AUTHZ_NONE
                None,
                RPC_C_AUTHN_LEVEL_CALL,
                RPC_C_IMP_LEVEL_IMPERSONATE,
                None,
                EOAC_NONE,
            );

            let language = BSTR::from("WQL");
            let query = BSTR::from("SELECT CurrentBrightness FROM WmiMonitorBrightness");
            let enumerator = services.ExecQuery(
                &language,
                &query,
                WBEM_FLAG_FORWARD_ONLY | WBEM_FLAG_RETURN_IMMEDIATELY,
                None,
            ).ok()?;

            let mut objects = [None];
            let mut returned = 0;
            if enumerator.Next(2000, &mut objects, &mut returned).is_ok() && returned > 0 {
                if let Some(obj) = &objects[0] {
                    let prop_name = BSTR::from("CurrentBrightness");
                    let mut variant = windows::core::VARIANT::default();
                    if obj.Get(&prop_name, 0, &mut variant, None, None).is_ok() {
                        if let Ok(b) = variant.to_string().parse::<u8>() {
                            if let Ok(mut guard) = BRIGHTNESS_CACHE.lock() {
                                *guard = Some((Instant::now(), b));
                            }
                            return Some(b);
                        }
                    }
                }
            }
        }
        None
    }

    #[cfg(not(target_os = "windows"))]
    pub fn query_brightness() -> Option<u8> {
        Some(65)
    }

    fn apply_thermal_status(telemetry: &mut HardwareTelemetry) {
        if let Some(t) = telemetry.cpu_temp_celsius {
            telemetry.cpu_thermal_status = if t >= 85.0 {
                "Critical".to_string()
            } else if t >= 75.0 {
                "High".to_string()
            } else if t >= 60.0 {
                "Warm".to_string()
            } else {
                "Normal".to_string()
            };
        } else {
            telemetry.cpu_thermal_status = "Normal".to_string();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_hardware_monitor_dxgi_and_brightness() {
        let (gpu_name, dedicated, shared) = HardwareMonitor::query_dxgi_gpu();
        println!("GPU Name: {}, Dedicated: {} MB, Shared: {} MB", gpu_name, dedicated / (1024*1024), shared / (1024*1024));
        assert!(!gpu_name.is_empty());

        let brightness = HardwareMonitor::query_brightness();
        println!("Brightness: {:?}", brightness);
    }
}
