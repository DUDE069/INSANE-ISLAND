use serde::{Deserialize, Serialize};
use std::net::{IpAddr, UdpSocket};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ConnectivityStatus {
    pub local_ip: String,
    pub port: u16,
    pub pairing_url: String,
    pub pairing_pin: String,
    pub is_active: bool,
    pub connected_peers: usize,
}

pub struct ConnectivityManager {
    status: Mutex<ConnectivityStatus>,
}

impl ConnectivityManager {
    pub fn new() -> Self {
        let local_ip = Self::get_local_ip().unwrap_or_else(|| "192.168.1.100".to_string());
        let port = 8099;
        let pairing_url = format!("http://{}:{}/drop", local_ip, port);

        Self {
            status: Mutex::new(ConnectivityStatus {
                local_ip,
                port,
                pairing_url,
                pairing_pin: "8492".to_string(),
                is_active: true,
                connected_peers: 1,
            }),
        }
    }

    /// Determine primary local network IPv4 address via UDP socket route
    fn get_local_ip() -> Option<String> {
        let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(addr) = socket.local_addr() {
                if let IpAddr::V4(ip) = addr.ip() {
                    return Some(ip.to_string());
                }
            }
        }
        // Fallback for private intranet / offline local router
        let socket2 = UdpSocket::bind("0.0.0.0:0").ok()?;
        if socket2.connect("192.168.1.1:80").is_ok() {
            if let Ok(addr) = socket2.local_addr() {
                if let IpAddr::V4(ip) = addr.ip() {
                    return Some(ip.to_string());
                }
            }
        }
        Some("127.0.0.1".to_string())
    }

    pub fn get_status(&self) -> ConnectivityStatus {
        self.status.lock().unwrap().clone()
    }

    pub fn regenerate_pin(&self) -> String {
        let new_pin = format!("{:04}", (std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_millis() % 9000) + 1000);
        let mut st = self.status.lock().unwrap();
        st.pairing_pin = new_pin.clone();
        new_pin
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_connectivity_manager() {
        let conn = ConnectivityManager::new();
        let status = conn.get_status();

        assert!(status.port > 0);
        assert!(!status.local_ip.is_empty());
        assert!(status.pairing_url.contains(&status.local_ip));

        let new_pin = conn.regenerate_pin();
        assert_eq!(new_pin.len(), 4);
    }
}
