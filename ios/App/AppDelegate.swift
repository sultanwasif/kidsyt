import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool { true }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let web = WebViewController()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        web.startURL = connectionOptions.userActivities.compactMap { signInLink($0) }.first
        let window = UIWindow(windowScene: scene)
        window.rootViewController = web
        window.makeKeyAndVisible()
        self.window = window
    }

    /// A sign-in link tapped in one of our emails.
    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        if let url = signInLink(userActivity) { web.open(url) }
    }

    func sceneDidBecomeActive(_ scene: UIScene) { web.run("window.kytShared && window.kytShared()") }
    func sceneDidEnterBackground(_ scene: UIScene) { web.run("window.kytPause && window.kytPause()") }

    private func signInLink(_ activity: NSUserActivity) -> URL? {
        guard activity.activityType == NSUserActivityTypeBrowsingWeb, let url = activity.webpageURL,
              url.scheme == "https", url.host == Site.host, url.path == "/app-signin" else { return nil }
        return url
    }
}
