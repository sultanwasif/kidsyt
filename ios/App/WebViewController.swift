import UIKit
import WebKit

enum Site {
    static let host = "tv.ehfservices.com"
    static let home = URL(string: "https://tv.ehfservices.com/")!
}

/// Shows the parent app and blocks every other website, so a child can't wander off to YouTube.
/// YouTube's player itself is left untouched.
final class WebViewController: UIViewController {
    var startURL: URL?
    private var webView: WKWebView!
    private let offline = UIStackView()
    private var fullscreen = false
    private var normalEdges: [NSLayoutConstraint] = []          // clear of the notch
    private var fullscreenEdges: [NSLayoutConstraint] = []      // the whole screen; the page keeps the video clear of the notch
    private let background = UIColor(named: "Background") ?? .black

    /// The page calls these as window.HassleFreeTV.*; the ones with an answer return a promise.
    private static let bridge = """
    window.HassleFreeTV = (() => {
      const call = (name, value) => window.webkit.messageHandlers.hf.postMessage({ name, value: value === undefined ? null : value });
      const tell = (name, value) => { call(name, value).catch(() => {}); };
      return {
        ios: true, isPhone: () => true,
        keepAwake: on => tell('keepAwake', on), setFullscreen: on => tell('setFullscreen', on),
        faceIdState: () => call('faceIdState'), faceIdSave: pin => call('faceIdSave', pin),
        faceIdPin: () => call('faceIdPin'), faceIdClear: () => call('faceIdClear'),
        shared: () => call('shared'), sharedRemove: link => call('sharedRemove', link)
      };
    })();
    """

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = background

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsPictureInPictureMediaPlayback = false
        config.applicationNameForUserAgent = "HassleFreeTV-iOS/1.0"
        config.userContentController.addUserScript(
            WKUserScript(source: Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "hf")

        webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.isOpaque = false
        webView.backgroundColor = background
        webView.scrollView.backgroundColor = background
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        webView.allowsBackForwardNavigationGestures = true
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        let safe = view.safeAreaLayoutGuide
        normalEdges = [
            webView.topAnchor.constraint(equalTo: safe.topAnchor), webView.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: safe.leadingAnchor), webView.trailingAnchor.constraint(equalTo: safe.trailingAnchor)
        ]
        fullscreenEdges = [
            webView.topAnchor.constraint(equalTo: view.topAnchor), webView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: view.leadingAnchor), webView.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ]
        NSLayoutConstraint.activate(normalEdges)

        buildOfflineScreen()
        open(startURL ?? Site.home)
    }

    func open(_ url: URL) {
        startURL = url
        guard isViewLoaded else { return }
        offline.isHidden = true
        webView.load(URLRequest(url: url))
    }

    func run(_ script: String) {
        guard isViewLoaded else { return }
        webView.evaluateJavaScript(script, completionHandler: nil)
    }

    // MARK: No internet

    private func buildOfflineScreen() {
        let title = UILabel()
        title.text = "No internet connection"
        title.font = .preferredFont(forTextStyle: .title1)
        title.textColor = .white
        title.textAlignment = .center
        title.numberOfLines = 0
        let retry = UIButton(type: .system, primaryAction: UIAction(title: "Try again") { [weak self] _ in
            guard let self = self else { return }
            self.open(self.startURL ?? Site.home)
        })
        retry.titleLabel?.font = .preferredFont(forTextStyle: .headline)
        retry.tintColor = .systemYellow
        offline.axis = .vertical
        offline.spacing = 20
        offline.addArrangedSubview(title)
        offline.addArrangedSubview(retry)
        offline.isHidden = true
        offline.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(offline)
        NSLayoutConstraint.activate([
            offline.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            offline.leadingAnchor.constraint(equalTo: view.layoutMarginsGuide.leadingAnchor),
            offline.trailingAnchor.constraint(equalTo: view.layoutMarginsGuide.trailingAnchor)
        ])
    }

    // MARK: Full-screen video

    override var prefersStatusBarHidden: Bool { fullscreen }
    override var prefersHomeIndicatorAutoHidden: Bool { fullscreen }
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
        if traitCollection.userInterfaceIdiom == .pad { return .all }
        return fullscreen ? .landscape : .allButUpsideDown
    }

    private func setFullscreen(_ on: Bool) {
        guard on != fullscreen else { return }
        fullscreen = on
        NSLayoutConstraint.deactivate(on ? normalEdges : fullscreenEdges)
        NSLayoutConstraint.activate(on ? fullscreenEdges : normalEdges)
        setNeedsStatusBarAppearanceUpdate()
        setNeedsUpdateOfHomeIndicatorAutoHidden()
        setNeedsUpdateOfSupportedInterfaceOrientations()
        guard traitCollection.userInterfaceIdiom == .phone, let scene = view.window?.windowScene else { return }
        scene.requestGeometryUpdate(.iOS(interfaceOrientations: on ? .landscape : .portrait)) { _ in }
    }
}

// MARK: - Calls from the page

extension WebViewController: WKScriptMessageHandlerWithReply {
    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) async -> (Any?, String?) {
        // Only our own page may use these, never a frame inside it.
        let origin = message.frameInfo.securityOrigin
        guard message.frameInfo.isMainFrame, origin.host == Site.host, origin.protocol == "https",
              let body = message.body as? [String: Any], let name = body["name"] as? String else { return (nil, "Not allowed") }
        let on = body["value"] as? Bool ?? false
        let text = body["value"] as? String ?? ""
        switch name {
        case "keepAwake": UIApplication.shared.isIdleTimerDisabled = on
        case "setFullscreen": setFullscreen(on)
        case "faceIdState": return (ParentLock.state, nil)
        case "faceIdSave": return (ParentLock.save(pin: text), nil)
        case "faceIdPin":
            let pin = await ParentLock.readPin()
            return (pin ?? "", nil)
        case "faceIdClear": ParentLock.clear()
        case "shared": return (SharedLinks.all, nil)
        case "sharedRemove": SharedLinks.remove(text)
        default: return (nil, "Unknown call")
        }
        return (true, nil)
    }
}

// MARK: - Stay on our own site

extension WebViewController: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = navigationAction.request.url else { return .cancel }
        let ours = url.scheme == "https" && url.host == Site.host
        if let frame = navigationAction.targetFrame, !frame.isMainFrame {            // inside YouTube's player
            let isWeb = ["https", "http", "about", "blob", "data"].contains(url.scheme ?? "")
            let tappedAway = navigationAction.navigationType == .linkActivated && !ours
            return isWeb && !tappedAway ? .allow : blocked()
        }
        return ours || url.absoluteString == "about:blank" ? .allow : blocked()
    }

    private func blocked() -> WKNavigationActionPolicy {
        run("window.kytBlocked && window.kytBlocked()")
        return .cancel
    }

    /// Links that want a new window: ours open here, others were already blocked above.
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = navigationAction.request.url, url.scheme == "https", url.host == Site.host {
            webView.load(navigationAction.request)
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code != NSURLErrorCancelled { offline.isHidden = false }
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        offline.isHidden = true
        startURL = Site.home                       // "Try again" must not reuse an old sign-in link
        setFullscreen(false)
        UIApplication.shared.isIdleTimerDisabled = false
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { open(Site.home) }
}
