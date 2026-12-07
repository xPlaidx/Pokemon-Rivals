import UIKit
import UniformTypeIdentifiers
import Capacitor
import WebKit
import AVFAudio
import UserNotifications
import MessageUI
import CoreMotion
import HealthKit
import WidgetKit
import SafariServices

// Bundle-only native playback avoids WKWebView AudioContext suspension on device.
final class RivalsAudio: NSObject, AVAudioPlayerDelegate {
    private var players: [String: AVAudioPlayer] = [:]
    private var loops: [String: (TimeInterval, TimeInterval)] = [:]
    private var clock: Timer?
    func handle(_ body: Any) throws -> [String: Any] {
        guard let data = body as? [String: Any], let action = data["action"] as? String else {
            throw NSError(domain: "RivalsAudio", code: 1, userInfo: [NSLocalizedDescriptionKey: "Invalid audio request."])
        }
        if action == "stopAll" { stopAll(); return ["ok": true] }
        guard let id = data["id"] as? String else { return ["ok": false] }
        if action == "fade" {
            if let player = players[id] {
                let duration = min(1.5, max(0.1, (data["duration"] as? NSNumber)?.doubleValue ?? 0.45))
                player.setVolume(0, fadeDuration: duration)
                NSLog("Rivals audio fade: %@, %.2fs", id, duration)
                DispatchQueue.main.asyncAfter(deadline: .now() + duration) { [weak self] in
                    guard self?.players[id] === player else { return }
                    player.stop(); self?.players.removeValue(forKey: id); self?.loops.removeValue(forKey: id)
                }
            }
            return ["ok": true]
        }
        if action == "stop" {
            players.removeValue(forKey: id)?.stop(); loops.removeValue(forKey: id)
            return ["ok": true]
        }
        guard action == "play", let path = data["path"] as? String,
              path.range(of: "^(battle/[a-z0-9_]+|cries/[a-z0-9]+)\\.wav$", options: .regularExpression) != nil,
              let url = Bundle.main.url(forResource: path, withExtension: nil, subdirectory: "public/emerald/audio") else {
            throw NSError(domain: "RivalsAudio", code: 2, userInfo: [NSLocalizedDescriptionKey: "Bundled sound not found."])
        }
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try session.setActive(true)
        let player = try AVAudioPlayer(contentsOf: url)
        player.delegate = self
        player.volume = min(1, max(0, (data["volume"] as? NSNumber)?.floatValue ?? 0.5))
        let loop = data["loop"] as? Bool ?? false
        if loop {
            let start = max(0, (data["loopStart"] as? NSNumber)?.doubleValue ?? 0)
            let end = min(player.duration, (data["loopEnd"] as? NSNumber)?.doubleValue ?? player.duration)
            if end > start { loops[id] = (start, end) }
            player.numberOfLoops = -1
        }
        player.prepareToPlay()
        guard player.play() else { throw NSError(domain: "RivalsAudio", code: 3, userInfo: [NSLocalizedDescriptionKey: "iOS could not start audio playback."]) }
        players[id]?.stop(); players[id] = player
        if clock == nil {
            clock = Timer.scheduledTimer(withTimeInterval: 0.02, repeats: true) { [weak self] _ in self?.tick() }
        }
        NSLog("Rivals audio playing: %@, volume %.2f", path, session.outputVolume)
        return ["ok": true, "duration": player.duration, "outputVolume": session.outputVolume]
    }
    private func tick() {
        for (id, range) in loops {
            if let player = players[id], player.isPlaying, player.currentTime >= range.1 {
                player.currentTime = range.0 + (player.currentTime - range.1)
            }
        }
        if players.isEmpty { clock?.invalidate(); clock = nil }
    }
    func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
        for id in players.keys.filter({ players[$0] === player }) { players.removeValue(forKey: id); loops.removeValue(forKey: id) }
    }
    func stopAll() {
        players.values.forEach { $0.stop() }; players.removeAll(); loops.removeAll()
        clock?.invalidate(); clock = nil
    }
}

// A foreground companion in the app's own window, beside the cutout.
// This does not create a Live Activity or draw into the system-owned Island.
final class RivalsBridgeViewController: CAPBridgeViewController {
    private let pet = UIImageView()
    private var petKey = ""
    override func viewDidLoad() {
        super.viewDidLoad()
        pet.isAccessibilityElement = true
        pet.layer.magnificationFilter = .nearest
        pet.layer.minificationFilter = .nearest
        pet.contentMode = .scaleAspectFit
        pet.isHidden = true
        view.addSubview(pet)
    }
    // Smallest rectangle (in pixels) that holds every non-transparent pixel
    // of every given image, so cropped frames do not jitter.
    private static func visibleBounds(of cells: [CGImage]) -> CGRect {
        var minX = Int.max, minY = Int.max, maxX = -1, maxY = -1
        for cell in cells {
            let w = cell.width, h = cell.height
            var pixels = [UInt8](repeating: 0, count: w * h * 4)
            guard let context = CGContext(data: &pixels, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                          space: CGColorSpaceCreateDeviceRGB(),
                                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { continue }
            context.draw(cell, in: CGRect(x: 0, y: 0, width: w, height: h))
            for y in 0 ..< h {
                for x in 0 ..< w where pixels[(y * w + x) * 4 + 3] > 8 {
                    minX = min(minX, x); maxX = max(maxX, x)
                    minY = min(minY, y); maxY = max(maxY, y)
                }
            }
        }
        guard maxX >= minX, maxY >= minY else { return CGRect(x: 0, y: 0, width: 64, height: 64) }
        return CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)
    }
    private static func cropped(_ image: CGImage) -> CGImage {
        image.cropping(to: visibleBounds(of: [image])) ?? image
    }
    private func loadImage(_ id: String, _ folder: String) -> CGImage? {
        guard let url = Bundle.main.url(forResource: id, withExtension: "png", subdirectory: "public/sprites/" + folder),
              let image = UIImage(contentsOfFile: url.path)?.cgImage else { return nil }
        return RivalsBridgeViewController.cropped(image)
    }
    // The two front-facing animation poses. Facing is flipped by mirroring.
    private var idleFrames: [CGImage] = []
    private var routine: DispatchWorkItem?
    private var routineStep = 0
    private var offsetX: CGFloat = 0
    private var maxOffset: CGFloat = 0
    private func show(_ image: CGImage?, mirrored: Bool = false) {
        guard let image else { return }
        pet.image = UIImage(cgImage: image, scale: 1, orientation: mirrored ? .upMirrored : .up)
    }
    func updatePet(id: String?, shiny: Bool, name: String?) {
        guard let id, id.range(of: "^[a-z0-9]+$", options: .regularExpression) != nil,
              let file = Bundle.main.url(forResource: id, withExtension: "png", subdirectory: shiny ? "public/sprites/pet-shiny" : "public/sprites/pet"),
              let sheet = UIImage(contentsOfFile: file.path)?.cgImage else {
            routine?.cancel(); routine = nil
            pet.image = nil
            petKey = ""
            pet.layer.removeAllAnimations()
            pet.isHidden = true
            return
        }
        pet.accessibilityLabel = "Poké-Pet: " + (name ?? id)
        let reduced = UIAccessibility.isReduceMotionEnabled
        let key = id + (shiny ? "-shiny" : "") + (reduced ? "-static" : "")
        if key != petKey {
            petKey = key
            routine?.cancel(); routine = nil
            pet.layer.removeAllAnimations()
            pet.transform = .identity
            offsetX = 0
            let cells = (0 ..< sheet.height / 64).compactMap { row in
                sheet.cropping(to: CGRect(x: 0, y: row * 64, width: 64, height: 64))
            }
            let box = RivalsBridgeViewController.visibleBounds(of: cells)
            idleFrames = cells.compactMap { $0.cropping(to: box) }
            show(idleFrames.first)
            routineStep = 0
            if !reduced { runRoutine() }
        }
        view.setNeedsLayout()
    }
    // A slow, cozy loop: breathe, wander a little, sit with its back turned
    // looking at the island, wander back. Nothing here is quick.
    private func runRoutine() {
        guard !idleFrames.isEmpty else { return }
        // (seconds, drift) - drift: -1 left, 0 stay, 1 right
        let steps: [(Double, Int)] = [
            (7, 0), (6, 1), (6, 0), (7, 0), (6, -1), (7, 0), (6, 0), (6, -1), (6, 1),
        ]
        let (seconds, drift) = steps[routineStep % steps.count]
        routineStep += 1
        let target = drift == 0 ? offsetX : (drift > 0 ? maxOffset : -maxOffset)
        let facingLeft = drift < 0
        show(idleFrames.first, mirrored: facingLeft)
        if target != offsetX {
            UIView.animate(withDuration: seconds * 0.75, delay: 0, options: [.curveEaseInOut, .allowUserInteraction]) {
                self.pet.transform = CGAffineTransform(translationX: target, y: 0)
            }
            offsetX = target
        }
        // Gentle breathing: the second pose for a moment every few seconds.
        let blinkAt = seconds * 0.5
        if idleFrames.count > 1 {
            let blink = DispatchWorkItem { [weak self] in
                guard let self else { return }
                self.show(self.idleFrames[1], mirrored: facingLeft)
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { [weak self] in
                    guard let self, self.routine != nil else { return }
                    self.show(self.idleFrames[0], mirrored: facingLeft)
                }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + blinkAt, execute: blink)
        }
        let next = DispatchWorkItem { [weak self] in self?.runRoutine() }
        routine = next
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: next)
    }
    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let top = view.safeAreaInsets.top
        let portrait = view.window?.windowScene?.interfaceOrientation.isPortrait == true
        pet.isHidden = pet.image == nil || top < 51 || !portrait
        // Fills the gap between the status-bar clock and the Dynamic Island
        // (about 126pt wide, centred). The clock and its Focus icon end near 27%
        // of the screen width, so the gap runs from there to the island's edge.
        let islandLeft = view.bounds.midX - 63
        let clockEnd = view.bounds.width * 0.27
        let gap = max(0, islandLeft - clockEnd)
        let size = min(34, max(22, gap - 4))
        let x = clockEnd + (gap - size) / 2
        // The island is about 37pt tall and starts 11pt from the top.
        pet.bounds = CGRect(x: 0, y: 0, width: size, height: size)
        pet.center = CGPoint(x: x + size / 2, y: 29.5)
        let room = max(0, (gap - size) / 2 - 2)
        if room != maxOffset {
            maxOffset = room >= 2 ? room : 0
            if maxOffset == 0 { pet.transform = .identity; offsetX = 0 } else { offsetX = min(max(offsetX, -maxOffset), maxOffset) }
        }
        view.bringSubviewToFront(pet)
    }
}


/// In-app Mail composer for Settings → Feedback: recipient, text and
/// screenshots are filled in, the player just taps Send.
// Local notifications. The web app works out what to send and hands the phone the
// whole list each time ("schedule" replaces everything), so nothing stale is left
// behind. Tapping one sends the screen to open back to the web app.
final class RivalsNotifier: NSObject, UNUserNotificationCenterDelegate {
    static let shared = RivalsNotifier()
    weak var bridge: RivalsBridgeViewController?
    private var pendingScreen: String?
    // Device token for remote (push) notifications, once iOS has handed it over.
    var pushToken: String?

    func deliverPushToken() {
        guard let token = pushToken, let web = bridge?.webView else { return }
        let safe = token.filter { $0.isHexDigit }
        web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:push-token',{detail:{token:'\(safe)'}}))", completionHandler: nil)
    }

    func handle(_ body: Any, reply: @escaping (Any?, String?) -> Void) {
        let center = UNUserNotificationCenter.current()
        // A plain true/false asks for (or clears) permission, as before.
        if let enabled = body as? Bool {
            if enabled {
                center.requestAuthorization(options: [.alert, .sound, .badge]) { allowed, error in
                    DispatchQueue.main.async { reply(allowed, error?.localizedDescription) }
                }
            } else {
                center.removeAllPendingNotificationRequests()
                center.removeAllDeliveredNotifications()
                reply(true, nil)
            }
            return
        }
        guard let payload = body as? [String: Any], let action = payload["action"] as? String else {
            reply(nil, "Invalid notifications request.")
            return
        }
        switch action {
        case "clear":
            center.removeAllPendingNotificationRequests()
            reply(true, nil)
        case "registerPush":
            // Asks iOS for a device token (needs notification permission). The token comes back
            // through AppDelegate and is sent to the web app as an event; a known one is returned now.
            DispatchQueue.main.async {
                UIApplication.shared.registerForRemoteNotifications()
                reply(self.pushToken ?? "", nil)
            }
        case "unregisterPush":
            DispatchQueue.main.async {
                UIApplication.shared.unregisterForRemoteNotifications()
                self.pushToken = nil
                reply(true, nil)
            }
        case "pending":
            // The web app asks when it starts (a tap can launch the app cold) and
            // again once it has handled a tap, which clears it.
            let screen = pendingScreen
            pendingScreen = nil
            reply(screen ?? "", nil)
        case "schedule":
            let items = payload["items"] as? [[String: Any]] ?? []
            center.getNotificationSettings { settings in
                guard settings.authorizationStatus == .authorized || settings.authorizationStatus == .provisional else {
                    DispatchQueue.main.async { reply(false, nil) }
                    return
                }
                center.removeAllPendingNotificationRequests()
                var scheduled = 0
                // iOS keeps at most 64 pending; the app sends far fewer.
                for item in items.prefix(40) {
                    guard let id = item["id"] as? String,
                          let title = item["title"] as? String,
                          let text = item["body"] as? String,
                          let delay = (item["delay"] as? NSNumber)?.doubleValue, delay >= 1 else { continue }
                    let content = UNMutableNotificationContent()
                    content.title = title
                    content.body = text
                    content.sound = .default
                    content.threadIdentifier = "rivals"
                    content.userInfo = ["screen": item["screen"] as? String ?? "home"]
                    // iOS draws the notification's icon itself, from the installed app, so the app does not add a picture.
                    let trigger = UNTimeIntervalNotificationTrigger(timeInterval: delay, repeats: false)
                    center.add(UNNotificationRequest(identifier: id, content: content, trigger: trigger)) { _ in }
                    scheduled += 1
                }
                DispatchQueue.main.async { reply(scheduled, nil) }
            }
        default:
            reply(nil, "Unknown notifications action.")
        }
    }

    // In the app itself the game already shows its own notices: no banner on top.
    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        // An "a new version is out" push while the app is open: no banner, but the app looks for the update right away.
        if notification.request.content.userInfo["kind"] as? String == "update" {
            DispatchQueue.main.async { [weak self] in
                self?.bridge?.webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:update-hint'))", completionHandler: nil)
            }
        }
        if notification.request.content.userInfo["kind"] as? String == "gift" {
            DispatchQueue.main.async { [weak self] in
                self?.bridge?.webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:gift-hint'))", completionHandler: nil)
            }
        }
        // A friend push (request, message, challenge, trade...): no banner, but the app checks for it right away.
        if notification.request.content.userInfo["kind"] as? String == "friend" {
            DispatchQueue.main.async { [weak self] in
                self?.bridge?.webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:friend-push'))", completionHandler: nil)
            }
        }
        completionHandler([])
    }
    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        let info = response.notification.request.content.userInfo
        let screen = info["screen"] as? String ?? "home"
        if screen == "friends", let tradeId = info["tradeId"] as? String, tradeId.count == 8,
           tradeId.range(of: #"^[0-9A-F]{8}$"#, options: .regularExpression) != nil {
            pendingScreen = "trade-\(tradeId)"
        } else {
            pendingScreen = screen
        }
        DispatchQueue.main.async { [weak self] in self?.deliverPending() }
        completionHandler()
    }
    func open(screen: String) {
        pendingScreen = screen
        DispatchQueue.main.async { [weak self] in self?.deliverPending() }
    }
    // Sets a global the web app reads on start-up (a tap can launch the app cold)
    // and fires an event for when it is already open.
    func deliverPending() {
        guard let screen = pendingScreen, let web = bridge?.webView else { return }
        // Trade links carry an eight-character server ID; allow only the exact safe format.
        let isTrade = screen.count == 14 && screen.range(of: #"^trade-[0-9A-F]{8}$"#, options: .regularExpression) != nil
        let safe = isTrade ? screen : screen.filter { $0.isLetter || $0 == "-" }
        // Kept until the web app has taken it ("pending"), so a page that is still
        // loading can pick it up afterwards.
        web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:notification',{detail:{screen:'\(safe)'}}))", completionHandler: nil)
    }
}
final class RivalsMail: NSObject, MFMailComposeViewControllerDelegate {
    private var reply: ((Any?, String?) -> Void)?
    func handle(_ body: Any, presenter: UIViewController?, reply: @escaping (Any?, String?) -> Void) {
        guard let dict = body as? [String: Any], let presenter = presenter else { reply(nil, "Cannot open Mail."); return }
        // No Mail account on this device: tell the page so it can fall back.
        guard MFMailComposeViewController.canSendMail() else { reply("unavailable", nil); return }
        guard self.reply == nil else { reply(nil, "Mail is already open."); return }
        let composer = MFMailComposeViewController()
        composer.mailComposeDelegate = self
        composer.setToRecipients((dict["to"] as? String).map { [$0] } ?? [])
        composer.setSubject(dict["subject"] as? String ?? "")
        composer.setMessageBody(dict["body"] as? String ?? "", isHTML: false)
        for (index, item) in ((dict["images"] as? [String]) ?? []).prefix(4).enumerated() {
            let base64 = item.components(separatedBy: ",").last ?? item
            if let data = Data(base64Encoded: base64) {
                composer.addAttachmentData(data, mimeType: "image/jpeg", fileName: "screenshot-\(index + 1).jpg")
            }
        }
        self.reply = reply
        presenter.present(composer, animated: true)
    }
    func mailComposeController(_ controller: MFMailComposeViewController, didFinishWith result: MFMailComposeResult, error: Error?) {
        controller.dismiss(animated: true)
        let done = reply
        reply = nil
        switch result {
        case .sent: done?("sent", nil)
        case .saved: done?("saved", nil)
        case .cancelled: done?("cancelled", nil)
        default: done?(nil, error?.localizedDescription ?? "Mail could not send the message.")
        }
    }
}

/// Backup files: an app-private "Backups" folder and an optional folder the
/// player picked in the Files app (iCloud Drive, Google Drive, ...).
final class RivalsBackup: NSObject, UIDocumentPickerDelegate {
    private let bookmarkKey = "rivals.backup.folder.bookmark"
    private var pending: ((Any?, String?) -> Void)?
    private var pendingKind = ""
    private let prefix = "Rivals-Backup-"

    private var appDirectory: URL {
        let base = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        let dir = base.appendingPathComponent("Backups", isDirectory: true)
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }
    /// The player's folder, or nil if none is chosen / it can no longer be opened.
    private func chosenFolder() -> URL? {
        guard let data = UserDefaults.standard.data(forKey: bookmarkKey) else { return nil }
        var stale = false
        guard let url = try? URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale) else { return nil }
        if stale, let fresh = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
            UserDefaults.standard.set(fresh, forKey: bookmarkKey)
        }
        return url
    }
    private func withDirectory<T>(_ location: String, _ body: (URL) throws -> T) throws -> T {
        if location == "folder" {
            guard let url = chosenFolder() else { throw NSError(domain: "Rivals", code: 1, userInfo: [NSLocalizedDescriptionKey: "Backup folder is unavailable."]) }
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            return try body(url)
        }
        return try body(appDirectory)
    }
    private func safeName(_ value: Any?) throws -> String {
        guard let name = value as? String, name.hasPrefix(prefix), !name.contains("/"), name.count < 80 else {
            throw NSError(domain: "Rivals", code: 2, userInfo: [NSLocalizedDescriptionKey: "Invalid backup name."])
        }
        return name
    }
    private func coordinatedWrite(_ data: Data, to url: URL) throws {
        var failure: NSError?
        var result: Error?
        NSFileCoordinator().coordinate(writingItemAt: url, options: .forReplacing, error: &failure) { target in
            do { try data.write(to: target, options: .atomic) } catch { result = error }
        }
        if let failure = failure { throw failure }
        if let result = result { throw result }
    }
    private func coordinatedRead(_ url: URL) throws -> Data {
        var failure: NSError?
        var result: Result<Data, Error> = .failure(NSError(domain: "Rivals", code: 3))
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &failure) { target in
            result = Result { try Data(contentsOf: target) }
        }
        if let failure = failure { throw failure }
        return try result.get()
    }

    func handle(_ body: Any, presenter: UIViewController?, reply: @escaping (Any?, String?) -> Void) {
        guard let request = body as? [String: Any], let action = request["action"] as? String else {
            reply(nil, "Invalid backup request."); return
        }
        do {
            switch action {
            case "status":
                let url = chosenFolder()
                var available = false
                if let url = url {
                    let scoped = url.startAccessingSecurityScopedResource()
                    available = FileManager.default.isReadableFile(atPath: url.path)
                    if scoped { url.stopAccessingSecurityScopedResource() }
                }
                reply(["hasFolder": url != nil, "folderName": url?.lastPathComponent ?? NSNull(), "available": available], nil)
            case "chooseFolder":
                present(UIDocumentPickerViewController(forOpeningContentTypes: [.folder]), kind: "folder", presenter: presenter, reply: reply)
            case "clearFolder":
                UserDefaults.standard.removeObject(forKey: bookmarkKey)
                reply("ok", nil)
            case "pickFile":
                present(UIDocumentPickerViewController(forOpeningContentTypes: [.item], asCopy: true), kind: "file", presenter: presenter, reply: reply)
            case "write":
                let name = try safeName(request["name"])
                guard let text = request["text"] as? String, let data = text.data(using: .utf8) else { throw NSError(domain: "Rivals", code: 4, userInfo: [NSLocalizedDescriptionKey: "Nothing to save."]) }
                try withDirectory(request["location"] as? String ?? "app") { dir in
                    try coordinatedWrite(data, to: dir.appendingPathComponent(name))
                }
                reply("ok", nil)
            case "read":
                let name = try safeName(request["name"])
                let text = try withDirectory(request["location"] as? String ?? "app") { dir -> String in
                    String(decoding: try coordinatedRead(dir.appendingPathComponent(name)), as: UTF8.self)
                }
                reply(text, nil)
            case "list":
                let items: [[String: Any]] = try withDirectory(request["location"] as? String ?? "app") { dir in
                    let names = (try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []
                    return names.filter { $0.hasPrefix(prefix) }.sorted(by: >).map { ["name": $0] }
                }
                reply(items, nil)
            case "prune":
                let keep = request["keep"] as? Int ?? 7
                try withDirectory(request["location"] as? String ?? "app") { dir in
                    let names = ((try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []).filter { $0.hasPrefix(prefix) }.sorted(by: >)
                    for name in names.dropFirst(max(keep, 1)) { try? FileManager.default.removeItem(at: dir.appendingPathComponent(name)) }
                }
                reply("ok", nil)
            case "share":
                let name = try safeName(request["name"])
                guard let text = request["text"] as? String else { throw NSError(domain: "Rivals", code: 4, userInfo: [NSLocalizedDescriptionKey: "Nothing to share."]) }
                let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                try text.data(using: .utf8)?.write(to: url, options: .atomic)
                let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
                sheet.popoverPresentationController?.sourceView = presenter?.view
                sheet.popoverPresentationController?.sourceRect = CGRect(x: (presenter?.view.bounds.midX ?? 0), y: (presenter?.view.bounds.midY ?? 0), width: 1, height: 1)
                sheet.completionWithItemsHandler = { _, completed, _, _ in reply(completed ? "ok" : nil, completed ? nil : "cancelled") }
                guard let presenter = presenter else { throw NSError(domain: "Rivals", code: 5, userInfo: [NSLocalizedDescriptionKey: "Cannot show the share sheet."]) }
                presenter.present(sheet, animated: true)
            default:
                reply(nil, "Unknown backup action.")
            }
        } catch {
            reply(nil, error.localizedDescription)
        }
    }
    private func present(_ picker: UIDocumentPickerViewController, kind: String, presenter: UIViewController?, reply: @escaping (Any?, String?) -> Void) {
        guard let presenter = presenter else { reply(nil, "Cannot show the file picker."); return }
        pending = reply
        pendingKind = kind
        picker.delegate = self
        picker.allowsMultipleSelection = false
        presenter.present(picker, animated: true)
    }
    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        let reply = pending; pending = nil
        guard let url = urls.first else { reply?(nil, "cancelled"); return }
        if pendingKind == "folder" {
            let scoped = url.startAccessingSecurityScopedResource()
            defer { if scoped { url.stopAccessingSecurityScopedResource() } }
            do {
                let data = try url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
                UserDefaults.standard.set(data, forKey: bookmarkKey)
                reply?(["hasFolder": true, "folderName": url.lastPathComponent, "available": true], nil)
            } catch {
                reply?(nil, error.localizedDescription)
            }
        } else {
            do { reply?(String(decoding: try Data(contentsOf: url), as: UTF8.self), nil) }
            catch { reply?(nil, error.localizedDescription) }
        }
    }
    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        let reply = pending; pending = nil
        reply?(nil, "cancelled")
    }
}

// Counts the player's steps for "walk to hatch" eggs. Apple Health is the main source: it already combines the phone, an
// Apple Watch and any wearable that syncs to Health, without counting the same walk twice. The phone's own motion counter is a
// fallback. Only a step count ever leaves this class, and it stays on the phone.
final class RivalsSteps {
    private let pedometer = CMPedometer()
    private let health = HKHealthStore()
    private var stepType: HKQuantityType? { HKObjectType.quantityType(forIdentifier: .stepCount) }

    func handle(_ body: Any, reply: @escaping (Any?, String?) -> Void) {
        let args = body as? [String: Any]
        let action = args?["action"] as? String ?? "status"
        let motionAvailable = CMPedometer.isStepCountingAvailable()
        let healthAvailable = HKHealthStore.isHealthDataAvailable() && stepType != nil
        let authorization: String
        switch CMPedometer.authorizationStatus() {
        case .authorized: authorization = "authorized"
        case .denied: authorization = "denied"
        case .restricted: authorization = "restricted"
        default: authorization = "undetermined"
        }
        if action == "status" {
            reply(["available": motionAvailable || healthAvailable, "motion": motionAvailable, "health": healthAvailable, "authorization": authorization], nil)
            return
        }
        // Asks iOS to let the app read step counts from Health (iOS never says whether read access was granted).
        if action == "healthAccess" {
            guard healthAvailable, let type = stepType else { reply(["health": false], nil); return }
            health.requestAuthorization(toShare: nil, read: [type]) { _, _ in
                DispatchQueue.main.async { reply(["health": true], nil) }
            }
            return
        }
        guard let from = (args?["from"] as? NSNumber)?.doubleValue,
              let to = (args?["to"] as? NSNumber)?.doubleValue, to > from else {
            reply(nil, "Step counting is unavailable.")
            return
        }
        let start = Date(timeIntervalSince1970: from / 1000), end = Date(timeIntervalSince1970: to / 1000)
        // Total steps in Health for a stretch of time, with overlapping sources already merged.
        if action == "health" {
            guard healthAvailable, let type = stepType else { reply(nil, "Apple Health is unavailable."); return }
            let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
            let query = HKStatisticsQuery(quantityType: type, quantitySamplePredicate: predicate, options: .cumulativeSum) { _, stats, error in
                DispatchQueue.main.async {
                    if let error = error {
                        reply(nil, error.localizedDescription)
                    } else {
                        let count = stats?.sumQuantity()?.doubleValue(for: HKUnit.count()) ?? 0
                        reply(["steps": Int(count.rounded())], nil)
                    }
                }
            }
            health.execute(query)
            return
        }
        guard action == "query", motionAvailable else {
            reply(nil, "Step counting is unavailable.")
            return
        }
        // The first query makes iOS ask for Motion & Fitness access.
        pedometer.queryPedometerData(from: start, to: end) { data, error in
            DispatchQueue.main.async {
                if let error = error {
                    reply(nil, error.localizedDescription)
                } else {
                    reply(["steps": data?.numberOfSteps.intValue ?? 0], nil)
                }
            }
        }
    }
}

// Saves the summary the Home and Lock Screen widgets read, with the pictures it names, then tells them to redraw.
final class RivalsWidgetStore {
    private static let group = "group.dev.rivals.prototype"
    private static let pictures = "^(sprites/gen3(-shiny)?/[a-z0-9]+|emerald/eggs/tall-egg(-[a-z]+)?|art/special-eggs/tall-egg)\\.png$"
    func save(_ body: Any) {
        guard let snapshot = body as? [String: Any], JSONSerialization.isValidJSONObject(snapshot),
              let data = try? JSONSerialization.data(withJSONObject: snapshot),
              let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.group) else { return }
        let images = folder.appendingPathComponent("images", isDirectory: true)
        try? FileManager.default.createDirectory(at: images, withIntermediateDirectories: true)
        for path in snapshot["images"] as? [String] ?? [] where path.range(of: Self.pictures, options: .regularExpression) != nil {
            let copy = images.appendingPathComponent(path.replacingOccurrences(of: "/", with: "_"))
            guard let source = Bundle.main.url(forResource: path, withExtension: nil, subdirectory: "public"),
                  let bytes = try? Data(contentsOf: source) else { continue }
            try? bytes.write(to: copy, options: .atomic)
        }
        do {
            try data.write(to: folder.appendingPathComponent("widgets.json"), options: .atomic)
            WidgetCenter.shared.reloadAllTimelines()
        } catch {
            NSLog("Rivals widgets: %@", error.localizedDescription)
        }
    }
}

class SceneDelegate: UIResponder, UIWindowSceneDelegate, WKScriptMessageHandler, WKScriptMessageHandlerWithReply {
    private weak var rivalsBridge: RivalsBridgeViewController?
    private let audio = RivalsAudio()
    private let backup = RivalsBackup()
    private let mail = RivalsMail()
    private let steps = RivalsSteps()
    private let widgets = RivalsWidgetStore()
    private let feedback = UIImpactFeedbackGenerator(style: .light)
    // Keep retired assets in the catalog for this transition, but never offer them to the bridge.
    private let retiredAppIcons: Set<String> = [
        "AppIconBulbasaur", "AppIconCharmander", "AppIconSquirtle", "AppIconPikachu",
        "AppIconRivalClash", "AppIconRivalsHorizon", "AppIconRivalsCrest"
    ]
    private var restoringRetiredAppIcon = false

    private func restoreRetiredAppIconIfNeeded() {
        let app = UIApplication.shared
        guard app.supportsAlternateIcons, !restoringRetiredAppIcon,
              let current = app.alternateIconName, retiredAppIcons.contains(current) else { return }
        restoringRetiredAppIcon = true
        app.setAlternateIconName(nil) { [weak self] _ in
            DispatchQueue.main.async { self?.restoringRetiredAppIcon = false }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        if message.name == "rivalsPet" {
            let payload = message.body as? [String: Any]
            DispatchQueue.main.async { [weak self] in
                self?.rivalsBridge?.updatePet(id: payload?["id"] as? String, shiny: payload?["shiny"] as? Bool ?? false, name: payload?["name"] as? String)
            }
            return
        }
        if message.name == "rivalsBrowser" {
            openReference(message.body as? String)
            return
        }
        if message.name == "rivalsWidgets" {
            widgets.save(message.body)
            return
        }
        guard message.name == "rivalsHaptic" else { return }
        let level = message.body as? String ?? "light"
        guard level != "off" else { return }
        let intensity: CGFloat = level == "strong" ? 1.0 : level == "medium" ? 0.65 : 0.3
        feedback.impactOccurred(intensity: intensity)
        feedback.prepare()
    }
    // The Pokémon reference pages open in Safari's in-app browser. Keep the destination allowlisted.
    private func openReference(_ text: String?) {
        guard let text, let url = URL(string: text), url.scheme == "https", let host = url.host else { return }
        let smogonSpecies = host == "www.smogon.com" && url.user == nil && url.password == nil &&
            url.port == nil && url.query == nil && url.fragment == nil &&
            url.path.range(of: #"^/dex/dp/pokemon/[a-z0-9-]+/?$"#, options: .regularExpression) != nil
        guard ["pokemondb.net", "www.serebii.net"].contains(host) || smogonSpecies else { return }
        DispatchQueue.main.async { [weak self] in
            var top: UIViewController? = self?.window?.rootViewController
            while let next = top?.presentedViewController { top = next }
            if top is SFSafariViewController { return }
            top?.present(SFSafariViewController(url: url), animated: true)
        }
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        if message.name == "rivalsNotifications" {
            guard message.frameInfo.isMainFrame else {
                replyHandler(nil, "Invalid notifications request.")
                return
            }
            RivalsNotifier.shared.handle(message.body, reply: replyHandler)
            return
        }
        if message.name == "rivalsBackup" {
            guard message.frameInfo.isMainFrame else { replyHandler(nil, "Main frame only."); return }
            let body = message.body
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { replyHandler(nil, "Unavailable."); return }
                self.backup.handle(body, presenter: self.rivalsBridge, reply: replyHandler)
            }
            return
        }
        if message.name == "rivalsSteps" {
            guard message.frameInfo.isMainFrame else { replyHandler(nil, "Main frame only."); return }
            let body = message.body
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { replyHandler(nil, "Unavailable."); return }
                self.steps.handle(body, reply: replyHandler)
            }
            return
        }
        if message.name == "rivalsMail" {
            guard message.frameInfo.isMainFrame else { replyHandler(nil, "Main frame only."); return }
            let body = message.body
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { replyHandler(nil, "Unavailable."); return }
                self.mail.handle(body, presenter: self.rivalsBridge, reply: replyHandler)
            }
            return
        }
        if message.name == "rivalsAppInfo" {
            // The installed version and build number (for the update check), and opening an install page in Safari.
            guard message.frameInfo.isMainFrame else { replyHandler(nil, "Main frame only."); return }
            let body = message.body as? [String: Any]
            if body?["action"] as? String == "open" {
                guard let text = body?["url"] as? String, let url = URL(string: text), url.scheme == "https", url.host != nil else {
                    replyHandler(nil, "Only https links can be opened.")
                    return
                }
                DispatchQueue.main.async {
                    UIApplication.shared.open(url, options: [:]) { ok in replyHandler(ok, nil) }
                }
                return
            }
            let info = Bundle.main.infoDictionary
            replyHandler([
                "version": info?["CFBundleShortVersionString"] as? String ?? "",
                "build": Int(info?["CFBundleVersion"] as? String ?? "") ?? 0,
            ], nil)
            return
        }
        if message.name == "rivalsAudio" {
            guard message.frameInfo.isMainFrame else { replyHandler(nil, "Main frame only."); return }
            DispatchQueue.main.async { [weak self] in
                do { replyHandler(try self?.audio.handle(message.body) ?? ["ok": false], nil) }
                catch { replyHandler(nil, error.localizedDescription) }
            }
            return
        }
        let names: [String: String] = [
            "great-ball": "AppIconGreatBall", "ultra-ball": "AppIconUltraBall",
            "premier-ball": "AppIconPremierBall", "master-ball": "AppIconMasterBall",
            "safari-ball": "AppIconSafariBall", "thunder-stone": "AppIconThunderStone",
            "emerald-gem": "AppIconEmeraldGem", "shiny-star": "AppIconShinyStar",
            "twilight-route": "AppIconTwilightRoute"
        ]
        guard message.name == "rivalsAppIcon", message.frameInfo.isMainFrame,
              let id = message.body as? String else {
            replyHandler(nil, "Choose a supported app icon.")
            return
        }
        let name: String?
        if id.range(of: #"^classic:(palette|background)-[a-z]+$"#, options: .regularExpression) != nil {
            let preset = id.split(separator: ":")[1]
            let candidate = "AppIconClassic" + preset.split(separator: "-").map { $0.prefix(1).uppercased() + $0.dropFirst() }.joined()
            let icons = Bundle.main.object(forInfoDictionaryKey: "CFBundleIcons") as? [String: Any]
            let alternates = icons?["CFBundleAlternateIcons"] as? [String: Any]
            guard alternates?[candidate] != nil else {
                replyHandler(nil, "That Classic icon color isn’t in this build.")
                return
            }
            name = candidate
        } else if id == "classic" || names[id] != nil {
            name = names[id]
        } else {
            replyHandler(nil, "Choose a supported app icon.")
            return
        }
        DispatchQueue.main.async {
            guard UIApplication.shared.supportsAlternateIcons else {
                replyHandler(nil, "App icon changes are unavailable on this device.")
                return
            }
            if UIApplication.shared.alternateIconName == name { replyHandler("ok", nil); return }
            UIApplication.shared.setAlternateIconName(name) { error in
                if let error = error { replyHandler(nil, error.localizedDescription) }
                else { replyHandler("ok", nil) }
            }
        }
    }
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        let bridge = RivalsBridgeViewController()
        rivalsBridge = bridge
        RivalsNotifier.shared.bridge = bridge
        bridge.loadViewIfNeeded()
        // Capacitor installs its own notification delegate while loading; ours must come after it.
        UNUserNotificationCenter.current().delegate = RivalsNotifier.shared
        bridge.webView?.configuration.userContentController.add(self, name: "rivalsHaptic")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsAppIcon")
        bridge.webView?.configuration.userContentController.add(self, name: "rivalsPet")
        bridge.webView?.configuration.userContentController.add(self, name: "rivalsWidgets")
        bridge.webView?.configuration.userContentController.add(self, name: "rivalsBrowser")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsAudio")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsBackup")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsMail")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsSteps")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsNotifications")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsAppInfo")
        feedback.prepare()
        window?.rootViewController = bridge
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        openFromWidget(connectionOptions.urlContexts)
    }

    // A tapped widget opens rivals://open/<screen>, which goes the same way as a tapped notification.
    private func openFromWidget(_ contexts: Set<UIOpenURLContext>) {
        guard let url = contexts.first?.url, url.scheme == "rivals", url.host == "open" else { return }
        RivalsNotifier.shared.open(screen: url.lastPathComponent)
    }

    func sceneWillResignActive(_ scene: UIScene) { audio.stopAll() }
    func sceneDidBecomeActive(_ scene: UIScene) {
        restoreRetiredAppIconIfNeeded()
        rivalsBridge?.webView?.evaluateJavaScript("window.dispatchEvent(new Event('rivals:audio-resume'))", completionHandler: nil)
        if UNUserNotificationCenter.current().delegate !== RivalsNotifier.shared {
            UNUserNotificationCenter.current().delegate = RivalsNotifier.shared
        }
        RivalsNotifier.shared.deliverPending()
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        openFromWidget(URLContexts)
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}
