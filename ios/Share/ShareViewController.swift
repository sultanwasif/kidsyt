import UIKit
import UniformTypeIdentifiers

/// Share → Hassle Free TV: saves the YouTube link for a parent to approve in the app. Nothing is added for the kids here.
final class ShareViewController: UIViewController {
    private let message = UILabel()

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        message.text = "Saving…"
        message.font = .preferredFont(forTextStyle: .title3)
        message.textAlignment = .center
        message.numberOfLines = 0
        let done = UIButton(configuration: .filled(), primaryAction: UIAction(title: "Done") { [weak self] _ in
            self?.extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
        })
        let stack = UIStackView(arrangedSubviews: [message, done])
        stack.axis = .vertical
        stack.spacing = 24
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerYAnchor.constraint(equalTo: view.centerYAnchor),
            stack.leadingAnchor.constraint(equalTo: view.layoutMarginsGuide.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: view.layoutMarginsGuide.trailingAnchor)
        ])
        Task { await save() }
    }

    private func save() async {
        guard let url = await sharedLink() else {
            message.text = "That isn't a YouTube link.\nShare a video, playlist or channel from YouTube."
            return
        }
        SharedLinks.add(url)
        message.text = "Saved ✓\nOpen Hassle Free TV and tap ⚙️ to approve it."
    }

    private func sharedLink() async -> URL? {
        let items = (extensionContext?.inputItems ?? []).compactMap { $0 as? NSExtensionItem }
        for provider in items.flatMap({ $0.attachments ?? [] }) {
            for type in [UTType.url.identifier, UTType.plainText.identifier] where provider.hasItemConformingToTypeIdentifier(type) {
                let value = try? await provider.loadItem(forTypeIdentifier: type, options: nil)
                if let url = value as? URL, SharedLinks.isYouTube(url) { return url }
                if let text = value as? String, let url = SharedLinks.youTubeURL(in: text) { return url }
            }
        }
        return nil
    }
}
