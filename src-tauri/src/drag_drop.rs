use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ShelfFile {
    pub id: String,
    pub name: String,
    pub path: String,
    pub size: String,
    pub file_type: String,
}

#[cfg(target_os = "windows")]
pub fn start_native_drag(paths: Vec<String>) -> Result<(), String> {
    use windows::core as windows_core;
    use windows::core::{implement, HRESULT};
    use windows::Win32::Foundation::{BOOL, DRAGDROP_S_CANCEL, DRAGDROP_S_DROP, S_OK};
    use windows::Win32::System::Com::{
        FORMATETC, IDataObject, IDataObject_Impl, STGMEDIUM, TYMED_HGLOBAL,
    };
    use windows::Win32::System::Memory::{GlobalAlloc, GlobalLock, GlobalUnlock, GMEM_MOVEABLE, GMEM_ZEROINIT};
    use windows::Win32::System::Ole::{
        DoDragDrop, IDropSource, IDropSource_Impl,
        DROPEFFECT, DROPEFFECT_COPY, DROPEFFECT_MOVE, DROPEFFECT_NONE, OleInitialize,
    };
    use windows::Win32::System::SystemServices::{MODIFIERKEYS_FLAGS, MK_LBUTTON};
    use windows::Win32::UI::Shell::DROPFILES;

    if paths.is_empty() {
        return Ok(());
    }

    // Windows OLE Drag and Drop must run on an STA (Apartment) thread
    let (tx, rx) = std::sync::mpsc::channel();

    std::thread::spawn(move || {
        unsafe {
            let _ = OleInitialize(None);

            // Prepare DROPFILES buffer
            let dropfiles_header_size = std::mem::size_of::<DROPFILES>();
            let mut wide_chars: Vec<u16> = Vec::new();
            for p in &paths {
                for c in p.encode_utf16() {
                    wide_chars.push(c);
                }
                wide_chars.push(0); // null terminate path
            }
            wide_chars.push(0); // double-null terminate list

            let total_bytes = dropfiles_header_size + wide_chars.len() * 2;
            let mut buffer = vec![0u8; total_bytes];

            let dropfiles = buffer.as_mut_ptr() as *mut DROPFILES;
            (*dropfiles).pFiles = dropfiles_header_size as u32;
            (*dropfiles).fWide = BOOL(1); // Unicode UTF-16
            let dest_wide = (buffer.as_mut_ptr() as usize + dropfiles_header_size) as *mut u16;
            std::ptr::copy_nonoverlapping(wide_chars.as_ptr(), dest_wide, wide_chars.len());

            #[implement(IDataObject)]
            struct FileDataObject {
                buffer: Vec<u8>,
            }

            #[allow(non_snake_case)]
            impl IDataObject_Impl for FileDataObject_Impl {
                fn GetData(&self, pformatetcIn: *const FORMATETC) -> windows_core::Result<STGMEDIUM> {
                    unsafe {
                        if pformatetcIn.is_null() {
                            return Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_POINTER));
                        }
                        let f = &*pformatetcIn;
                        if f.cfFormat == 15 /* CF_HDROP */ && (f.tymed & TYMED_HGLOBAL.0 as u32) != 0 {
                            let total_bytes = self.buffer.len();
                            let hglobal = match GlobalAlloc(GMEM_MOVEABLE | GMEM_ZEROINIT, total_bytes) {
                                Ok(h) => h,
                                Err(_) => return Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_OUTOFMEMORY)),
                            };
                            let ptr = GlobalLock(hglobal) as *mut u8;
                            if ptr.is_null() {
                                return Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_OUTOFMEMORY));
                            }
                            std::ptr::copy_nonoverlapping(self.buffer.as_ptr(), ptr, total_bytes);
                            let _ = GlobalUnlock(hglobal);

                            let mut stg = STGMEDIUM::default();
                            stg.tymed = TYMED_HGLOBAL.0 as u32;
                            stg.u.hGlobal = hglobal;
                            Ok(stg)
                        } else {
                            Err(windows_core::Error::from_hresult(windows::Win32::Foundation::DV_E_FORMATETC))
                        }
                    }
                }

                fn GetDataHere(&self, _pformatetc: *const FORMATETC, _pmedium: *mut STGMEDIUM) -> windows_core::Result<()> {
                    Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
                }

                fn QueryGetData(&self, pformatetc: *const FORMATETC) -> HRESULT {
                    unsafe {
                        if pformatetc.is_null() {
                            return windows::Win32::Foundation::E_POINTER;
                        }
                        let f = &*pformatetc;
                        if f.cfFormat == 15 /* CF_HDROP */ && (f.tymed & TYMED_HGLOBAL.0 as u32) != 0 {
                            S_OK
                        } else {
                            windows::Win32::Foundation::DV_E_FORMATETC
                        }
                    }
                }

                fn GetCanonicalFormatEtc(&self, _pformatectin: *const FORMATETC, _pformatetcout: *mut FORMATETC) -> HRESULT {
                    windows::Win32::Foundation::E_NOTIMPL
                }

                fn SetData(&self, _pformatetc: *const FORMATETC, _pmedium: *const STGMEDIUM, _frelease: BOOL) -> windows_core::Result<()> {
                    Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
                }

                fn EnumFormatEtc(&self, _dwdirection: u32) -> windows_core::Result<windows::Win32::System::Com::IEnumFORMATETC> {
                    Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
                }

                fn DAdvise(&self, _pformatetc: *const FORMATETC, _advf: u32, _padvsink: Option<&windows::Win32::System::Com::IAdviseSink>) -> windows_core::Result<u32> {
                    Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
                }

                fn DUnadvise(&self, _dwconnection: u32) -> windows_core::Result<()> {
                    Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
                }

                fn EnumDAdvise(&self) -> windows_core::Result<windows::Win32::System::Com::IEnumSTATDATA> {
                    Err(windows_core::Error::from_hresult(windows::Win32::Foundation::E_NOTIMPL))
                }
            }

            #[implement(IDropSource)]
            struct FileDropSource;

            impl IDropSource_Impl for FileDropSource_Impl {
                fn QueryContinueDrag(&self, fescapepressed: BOOL, grfkeystate: MODIFIERKEYS_FLAGS) -> HRESULT {
                    if fescapepressed.as_bool() {
                        return DRAGDROP_S_CANCEL;
                    }
                    if (grfkeystate.0 & MK_LBUTTON.0) == 0 {
                        return DRAGDROP_S_DROP;
                    }
                    S_OK
                }

                fn GiveFeedback(&self, _dweffect: DROPEFFECT) -> HRESULT {
                    windows::Win32::Foundation::DRAGDROP_S_USEDEFAULTCURSORS
                }
            }

            let data_obj: IDataObject = FileDataObject { buffer }.into();
            let drop_src: IDropSource = FileDropSource.into();

            let mut final_effect = DROPEFFECT_NONE;
            let _ = DoDragDrop(
                &data_obj,
                &drop_src,
                DROPEFFECT_COPY | DROPEFFECT_MOVE,
                &mut final_effect,
            );

            let _ = tx.send(Ok(()));
        }
    });

    rx.recv().unwrap_or(Ok(()))
}

#[cfg(not(target_os = "windows"))]
pub fn start_native_drag(_paths: Vec<String>) -> Result<(), String> {
    Ok(())
}
