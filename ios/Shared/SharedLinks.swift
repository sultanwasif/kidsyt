import Foundation

/// YouTube links sent with Share → Hassle Free TV, waiting for a parent.
/// Stored in the App Group, which both the app and the share button can read.
enum SharedLinks {
    private static let key = "sharedLinks"
    private static var store: UserDefaults? { UserDefaults(suiteName: "group.com.ehfservices.hasslefreetv") }

    static var all: [String] { store?.stringArray(forKey: key) ?? [] }

    static func add(_ url: URL) {
        let link = url.absoluteString
        let links = [link] + all.filter { $0 != link }
        store?.set(Array(links.prefix(20)), forKey: key)
    }

    static func remove(_ link: String) {
        store?.set(all.filter { $0 != link }, forKey: key)
    }

    /// Finds a YouTube link in shared text, or nil.
    static func youTubeURL(in text: String) -> URL? {
        guard let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) else { return nil }
        let range = NSRange(text.startIndex..., in: text)
        return detector.matches(in: text, range: range).compactMap { $0.url }.first(where: isYouTube)
    }

    static func isYouTube(_ url: URL) -> Bool {
        guard url.scheme == "https" || url.scheme == "http", let host = url.host?.lowercased() else { return false }
        return host == "youtu.be" || host == "youtube.com" || host.hasSuffix(".youtube.com")
    }
}
