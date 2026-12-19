import Foundation
import LocalAuthentication
import Security

/// Optional Face ID / Touch ID for Parent settings. The PIN is kept in this device's Keychain, and iOS releases it only
/// after a successful scan. Adding a new face or finger to the device makes it unreadable, so a child can't add their own.
enum ParentLock {
    private static let flag = "parentLockOn"
    private static var item: [String: Any] {
        [kSecClass as String: kSecClassGenericPassword,
         kSecAttrService as String: "com.ehfservices.hasslefreetv.parent",
         kSecAttrAccount as String: "pin"]
    }

    static var state: [String: Any] {
        let context = LAContext()
        let available = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        let name = context.biometryType == .touchID ? "Touch ID" : "Face ID"        // known only after canEvaluatePolicy
        return ["available": available, "enabled": available && UserDefaults.standard.bool(forKey: flag), "name": name]
    }

    static func save(pin: String) -> Bool {
        clear()
        guard pin.count == 4, let access = SecAccessControlCreateWithFlags(
            nil, kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly, .biometryCurrentSet, nil) else { return false }
        var query = item
        query[kSecAttrAccessControl as String] = access
        query[kSecValueData as String] = Data(pin.utf8)
        let ok = SecItemAdd(query as CFDictionary, nil) == errSecSuccess
        UserDefaults.standard.set(ok, forKey: flag)
        return ok
    }

    static func clear() {
        SecItemDelete(item as CFDictionary)
        UserDefaults.standard.set(false, forKey: flag)
    }

    static func readPin() async -> String? {
        guard UserDefaults.standard.bool(forKey: flag) else { return nil }
        return await withCheckedContinuation { (done: CheckedContinuation<String?, Never>) in
            DispatchQueue.global(qos: .userInitiated).async {                       // waits for the scan, so not on the main thread
                let context = LAContext()
                context.localizedReason = "Open Parent settings"
                var query = item
                query[kSecReturnData as String] = true
                query[kSecUseAuthenticationContext as String] = context
                var result: CFTypeRef?
                let status = SecItemCopyMatching(query as CFDictionary, &result)
                if status == errSecItemNotFound { clear() }                         // faces or fingers on the device changed
                let data = result as? Data
                done.resume(returning: data.flatMap { String(data: $0, encoding: .utf8) })
            }
        }
    }
}
