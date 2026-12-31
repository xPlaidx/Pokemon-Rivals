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
#if canImport(FoundationModels)
import FoundationModels
#endif
#if RIVALS_PERSONAL_CHATGPT
import AuthenticationServices
import CryptoKit
import Network
import Security
#endif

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
        if action == "volume" {
            if let player = players[id], let gain = (data["volume"] as? NSNumber)?.floatValue, gain.isFinite {
                player.setVolume(min(1, max(0, gain)), fadeDuration: 0.035)
            }
            return ["ok": true]
        }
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
        if data["phaseSync"] == nil {
            try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)
        }
        let player = try AVAudioPlayer(contentsOf: url)
        player.delegate = self
        let gain = min(1, max(0, (data["volume"] as? NSNumber)?.floatValue ?? 0.5))
        let fadeIn = min(1.5, max(0, (data["fadeIn"] as? NSNumber)?.doubleValue ?? 0))
        player.volume = fadeIn > 0 && data["phaseSync"] == nil ? 0 : gain
        let loop = data["loop"] as? Bool ?? false
        if loop {
            let start = max(0, (data["loopStart"] as? NSNumber)?.doubleValue ?? 0)
            let end = min(player.duration, (data["loopEnd"] as? NSNumber)?.doubleValue ?? player.duration)
            // A complete-file loop (the short music stem) can wrap sample-accurately.
            // Only the imported music's interior loop points need the timer.
            if end > start && (start > 0 || end < player.duration) { loops[id] = (start, end) }
            player.numberOfLoops = -1
        }
        player.prepareToPlay()
        let started: Bool
        var syncInfo: [String: Any] = [:]
        if let phase = data["phaseSync"] as? [String: Any] {
            guard ["battle/mus_trainer_final_pulse.wav", "battle/mus_gym_final_pulse.wav"].contains(path),
                  let baseId = phase["id"] as? String, let base = players[baseId], base.isPlaying,
                  let beat = (phase["beat"] as? NSNumber)?.doubleValue, beat.isFinite, (0.1 ... 1.0).contains(beat),
                  let beats = (phase["beats"] as? NSNumber)?.intValue, (1 ... 32).contains(beats) else {
                return ["ok": false]
            }
            // Both players use the same hardware clock. Schedule the added
            // layer against the trainer track's playhead without touching it.
            let deviceTime = base.deviceCurrentTime
            let playhead = base.currentTime
            let beatIndex = Int(ceil((playhead + 0.075) / beat))
            let offset = Double(beatIndex % beats) * beat
            let delay = Double(beatIndex) * beat - playhead
            guard offset < player.duration else { return ["ok": false] }
            player.currentTime = offset
            started = player.play(atTime: deviceTime + delay)
            syncInfo = ["delay": delay, "offset": offset]
        } else { started = player.play() }
        guard started else { throw NSError(domain: "RivalsAudio", code: 3, userInfo: [NSLocalizedDescriptionKey: "iOS could not start audio playback."]) }
        if fadeIn > 0 && data["phaseSync"] == nil { player.setVolume(gain, fadeDuration: fadeIn) }
        players[id]?.stop(); players[id] = player
        if clock == nil {
            clock = Timer.scheduledTimer(withTimeInterval: 0.02, repeats: true) { [weak self] _ in self?.tick() }
        }
        NSLog("Rivals audio playing: %@, volume %.2f", path, session.outputVolume)
        return ["ok": true, "duration": player.duration, "outputVolume": session.outputVolume].merging(syncInfo) { _, new in new }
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
        } else if screen == "friends", let roomId = info["battleRoomId"] as? String, roomId.count == 8,
                  roomId.range(of: #"^[0-9A-F]{8}$"#, options: .regularExpression) != nil {
            pendingScreen = "invite-\(roomId)"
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
        // Allow typed targets in addition to the existing plain page names.
        let isTarget = screen.range(of: #"\A(?:trade-[0-9A-F]{8}|invite-[0-9A-F]{8}|daycare-[0-2])\z"#, options: .regularExpression) != nil
        let safe = isTarget ? screen : screen.filter { $0.isASCII && ($0.isLetter || $0 == "-") }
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
    #if RIVALS_PERSONAL_CHATGPT
    private let personalChatGPT = PersonalChatGPT()
    #endif
    private let appleIntelligence = RivalsAppleIntelligence()
    private let rotomViewport = RotomKeyboardViewport()
    private let messageEditor = RivalsMessageEditor()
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
        if message.name == "rivalsMessageEditor" {
            guard let web = message.webView, web === rivalsBridge?.webView,
                  let payload = message.body as? [String: Any] else { return }
            messageEditor.handle(payload, web: web)
            return
        }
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
        if message.name == "rivalsRotomViewport" {
            let origin = message.frameInfo.securityOrigin
            guard message.frameInfo.isMainFrame, let webView = message.webView, webView === rivalsBridge?.webView,
                  origin.protocol == "capacitor", origin.host == "localhost", origin.port == 0,
                  let active = message.body as? Bool else {
                replyHandler(nil, "Invalid Rotom viewport request."); return
            }
            rotomViewport.setActive(active, webView: webView)
            replyHandler(["ok": true], nil)
            return
        }
        if message.name == "rivalsAppleIntelligence" {
            let origin = message.frameInfo.securityOrigin
            guard message.frameInfo.isMainFrame, message.webView === rivalsBridge?.webView,
                  origin.protocol == "capacitor", origin.host == "localhost", origin.port == 0,
                  let data = message.body as? [String: Any] else {
                replyHandler(nil, "Only Rivals’ bundled screen can use on-device Rotom.")
                return
            }
            appleIntelligence.handle(data, reply: replyHandler)
            return
        }
        #if RIVALS_PERSONAL_CHATGPT
        if message.name == "rivalsPersonalChatGPT" {
            let origin = message.frameInfo.securityOrigin
            guard message.frameInfo.isMainFrame,
                  message.webView === rivalsBridge?.webView,
                  origin.protocol == "capacitor", origin.host == "localhost", origin.port == 0 else {
                replyHandler(nil, "Only Rivals’ bundled screen can use the personal ChatGPT test.")
                return
            }
            guard let data = message.body as? [String: Any] else {
                replyHandler(nil, "Invalid ChatGPT request.")
                return
            }
            personalChatGPT.handle(data, reply: replyHandler)
            return
        }
        #endif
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
            "rivals": "AppIconRivals",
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
        bridge.webView?.configuration.userContentController.add(self, name: "rivalsMessageEditor")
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
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsAppleIntelligence")
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsRotomViewport")
        #if RIVALS_PERSONAL_CHATGPT
        bridge.webView?.configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "rivalsPersonalChatGPT")
        #endif
        feedback.prepare()
        window?.rootViewController = bridge
        window?.makeKeyAndVisible()
        let keyboardCenter = NotificationCenter.default
        for name in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardWillChangeFrameNotification,
                     UIResponder.keyboardWillHideNotification, UIResponder.keyboardDidChangeFrameNotification, UIResponder.keyboardDidHideNotification] {
            keyboardCenter.removeObserver(self, name: name, object: nil)
            keyboardCenter.addObserver(self, selector: #selector(mainKeyboardChanged(_:)), name: name, object: nil)
        }


        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)
        openFromWidget(connectionOptions.urlContexts)
    }

    // Navigation listens to the actual system keyboard, not a possibly resized
    // or panned WKWebView. Do not change WebView scrolling or the Rotom viewport.
    @objc private func mainKeyboardChanged(_ notification: Notification) {
        guard let web = rivalsBridge?.webView, let window = web.window, window.isKeyWindow else { return }
        if (notification.userInfo?[UIResponder.keyboardIsLocalUserInfoKey] as? Bool) == false { return }
        let hidden = notification.name == UIResponder.keyboardDidHideNotification
        var open = false
        var visibleHeight = web.bounds.height
        if !hidden, let frame = (notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue {
            let keyboard = window.screen.coordinateSpace.convert(frame, to: window)
            let bounds = window.bounds
            open = keyboard.maxY >= bounds.maxY - 8 && keyboard.width >= bounds.width * 0.7 &&
                keyboard.intersection(bounds).height > 40
            if open { visibleHeight = max(1, web.bounds.height - web.convert(keyboard, from: window).intersection(web.bounds).height) }
        }
        // Native Messages edits outside WKWebView. Give that screen both
        // opening and closing keyboard animation targets, without making
        // the rest of the app react early to an anticipated keyboard hide.
        let finished = hidden || notification.name == UIResponder.keyboardDidChangeFrameNotification
        let duration = finished ? 0.0 : min(1.0, max(0.0, notification.userInfo?[UIResponder.keyboardAnimationDurationUserInfoKey] as? Double ?? 0.25))
        let curve = notification.userInfo?[UIResponder.keyboardAnimationCurveUserInfoKey] as? Int ?? 7
        let phase = finished ? "did" : "will"
        let nextHeight = Int(visibleHeight.rounded(.down))
        let viewportWidth = Int(web.bounds.width.rounded())
        web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:message-keyboard-motion',{detail:{height:\(nextHeight),viewportWidth:\(viewportWidth),open:\(open),duration:\(duration * 1000),curve:\(curve),phase:'\(phase)'}}));")
        // Ignore close predictions until the system animation has finished.
        if !open && !hidden && notification.name != UIResponder.keyboardDidChangeFrameNotification { return }
        let state = open ? "up" : "down"
        let height = Int(visibleHeight.rounded(.down))
        web.evaluateJavaScript("document.documentElement.dataset.rivalsNativeKeyboardHeight='\(height)';document.documentElement.dataset.rivalsNativeKeyboard='\(state)';window.dispatchEvent(new Event('rivals:native-keyboard'));")
    }

    // A tapped widget opens rivals://open/<screen>, which goes the same way as a tapped notification.
    private func openFromWidget(_ contexts: Set<UIOpenURLContext>) {
        guard let url = contexts.first?.url, url.scheme == "rivals", url.host == "open" else { return }
        RivalsNotifier.shared.open(screen: url.lastPathComponent)
    }

    func sceneWillResignActive(_ scene: UIScene) {
        audio.stopAll()
        messageEditor.close()
        // UIKit will report a new keyboard frame if it returns on activation.
        rivalsBridge?.webView?.evaluateJavaScript("delete document.documentElement.dataset.rivalsNativeKeyboard;window.dispatchEvent(new Event('rivals:native-keyboard'));")
    }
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

#if RIVALS_PERSONAL_CHATGPT
struct PlanAttempt {
    let redirect: String
    let state: String
    let nonce: String
    let verifier: String

    init(port: UInt16, state: String) throws {
        redirect = "http://127.0.0.1:\(port)/auth/callback"
        self.state = state
        nonce = try PlanAttempt.random()
        verifier = try PlanAttempt.random()
    }

    private static func random() throws -> String {
        var bytes = [UInt8](repeating: 0, count: 32)
        let result = bytes.withUnsafeMutableBytes {
            SecRandomCopyBytes(kSecRandomDefault, $0.count, $0.baseAddress!)
        }
        guard result == errSecSuccess else { throw ProbeFailure("Secure randomness unavailable.") }
        return Data(bytes).urlBase64
    }

    var authorizationURL: URL? {
        let defaults = UserDefaults.standard
        let key = "rivals.personal.oauth.host-id"
        let host = defaults.string(forKey: key) ?? "urn:uuid:" + UUID().uuidString.lowercased()
        defaults.set(host, forKey: key)
        var url = URLComponents(string: "https://auth.openai.com/api/accounts/authorize")!
        let arguments = [
            "client_id": "dynamic_agent_client", "agent_name_hint": "Pokémon Rivals Beta",
            "ext_agent_host_id": host, "response_type": "code", "redirect_uri": redirect,
            "scope": "openid profile email resource.invoke chatgpt.tokens.use.direct",
            "resource": "https://api.openai.com/v1", "state": state, "nonce": nonce,
            "code_challenge_method": "S256",
            "code_challenge": Data(SHA256.hash(data: Data(verifier.utf8))).urlBase64
        ]
        url.queryItems = arguments.map { URLQueryItem(name: $0.key, value: $0.value) }
        return url.url
    }
}

struct ProbeFailure: LocalizedError {
    let message: String
    let reconnect: Bool
    init(_ message: String, reconnect: Bool = false) { self.message = message; self.reconnect = reconnect }
    var errorDescription: String? { message }
}

private extension Data {
    var urlBase64: String {
        base64EncodedString().replacingOccurrences(of: "=", with: "")
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_")
    }
    init?(urlBase64 value: String) {
        let text = value.replacingOccurrences(of: "-", with: "+").replacingOccurrences(of: "_", with: "/")
        self.init(base64Encoded: text + String(repeating: "=", count: (4 - text.count % 4) % 4))
    }
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate {
    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest, completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

// A direct plan request can deliver valid SSE without a Content-Type header.
// Mirror the official client: allow an omitted header, never accept explicit non-SSE,
// and only return a nonempty reply following a complete event.
struct PlanStream {
    private var lineBytes = Data()
    private var afterCR = false
    private var frames: [String] = []
    private var frameSize = 0
    private var wireSize = 0
    private var sawBOM = false
    private var text = ""

    static func checkContentType(_ raw: String?) throws {
        let mime = raw?.components(separatedBy: ";").first?
            .trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard let mime, !mime.isEmpty, mime != "text/event-stream" else { return }
        let safe = ["application/json", "text/html", "text/plain", "application/octet-stream"].contains(mime)
            ? mime : "unknown content type"
        throw ProbeFailure("ChatGPT returned a non-streaming reply (\(safe)).")
    }

    // Parse bytes explicitly so blank SSE separators survive and a partial line
    // can never grow without a bound. Handles CR, LF and CRLF line endings.
    mutating func feed(_ byte: UInt8) throws -> String? {
        if afterCR {
            afterCR = false
            if byte == 10 { return nil }
        }
        if byte == 13 || byte == 10 {
            afterCR = byte == 13
            guard let line = String(data: lineBytes, encoding: .utf8) else {
                throw ProbeFailure("ChatGPT returned invalid reply text.")
            }
            lineBytes.removeAll(keepingCapacity: true)
            return try consume(line)
        }
        lineBytes.append(byte)
        guard lineBytes.count <= 512_000 else { throw ProbeFailure("ChatGPT returned an oversized response line.") }
        return nil
    }

    private mutating func consume(_ raw: String) throws -> String? {
        let line = !sawBOM && raw.hasPrefix("\u{FEFF}") ? String(raw.dropFirst()) : raw
        sawBOM = true
        wireSize += raw.utf8.count + 1
        guard wireSize <= 2_000_000 else { throw ProbeFailure("The reply was too large to preview.") }
        if line.isEmpty {
            guard !frames.isEmpty else { return nil }
            let block = frames.joined(separator: "\n")
            frames.removeAll(keepingCapacity: true)
            frameSize = 0
            guard block != "[DONE]" else { return nil }
            guard let object = try? JSONSerialization.jsonObject(with: Data(block.utf8)) as? [String: Any],
                  let type = object["type"] as? String else {
                throw ProbeFailure("ChatGPT sent a malformed response event. Please try again.")
            }
            switch type {
            case "response.output_text.delta":
                guard let delta = object["delta"] as? String else {
                    throw ProbeFailure("ChatGPT sent a malformed text event. Please try again.")
                }
                text += delta
                guard text.utf8.count <= 6000 else { throw ProbeFailure("The reply was too long to preview.") }
            case "response.completed":
                guard let response = object["response"] as? [String: Any], response["status"] as? String == "completed",
                      !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                    throw ProbeFailure("ChatGPT did not return a completed build suggestion.")
                }
                return text
            case "error", "response.failed", "response.incomplete":
                throw ProbeFailure("ChatGPT did not finish its recommendation. Please try again.")
            default: break
            }
        } else if line == "data" || line.hasPrefix("data:") {
            var data = line.dropFirst(5)
            if data.first == " " { data = data.dropFirst() }
            frameSize += data.utf8.count + 1
            guard frameSize <= 512_000 else { throw ProbeFailure("ChatGPT returned an oversized response event.") }
            frames.append(String(data))
        }
        return nil
    }
}

// Rotom session storage (native only; no token is returned to WKWebView).
struct RotomPlanSession: Codable {
    let access: String
    let model: String
    let expiry: Date

    func isUsable(at now: Date = Date()) -> Bool {
        !access.isEmpty && !model.isEmpty && expiry.timeIntervalSince1970.isFinite && expiry > now
    }
}

struct RotomSessionVault {
    struct Store {
        let read: (String) throws -> Data?
        let write: (String, Data) throws -> Void
        let remove: (String) throws -> Void
    }

    let store: Store
    private static let service = "dev.rivals.prototype.rotom.chatgpt-session.v1"

    private func account(_ profile: String) -> String {
        Data(SHA256.hash(data: Data(profile.utf8))).base64EncodedString()
    }

    func restore(for profile: String, at now: Date = Date()) throws -> RotomPlanSession? {
        let key = account(profile)
        guard let bytes = try store.read(key) else { return nil }
        if let session = try? JSONDecoder().decode(RotomPlanSession.self, from: bytes), session.isUsable(at: now) {
            return session
        }
        try store.remove(key)
        return nil
    }

    func save(_ session: RotomPlanSession, for profile: String, at now: Date = Date()) throws {
        guard session.isUsable(at: now) else { throw ProbeFailure("Your ChatGPT session expired. Connect again.") }
        try store.write(account(profile), JSONEncoder().encode(session))
    }

    func remove(for profile: String) throws {
        try store.remove(account(profile))
    }

    static var keychain: RotomSessionVault {
        func query(_ account: String) -> [String: Any] {
            [kSecClass as String: kSecClassGenericPassword,
             kSecAttrService as String: service,
             kSecAttrAccount as String: account,
             kSecAttrSynchronizable as String: false]
        }
        func failure(_ status: OSStatus) -> ProbeFailure {
            if status == errSecInteractionNotAllowed {
                return ProbeFailure("Unlock your iPhone to access your saved ChatGPT connection.")
            }
            return ProbeFailure("Rivals couldn’t access your ChatGPT connection in Keychain. Try again.")
        }
        return RotomSessionVault(store: Store(
            read: { account in
                var request = query(account)
                request[kSecReturnData as String] = true
                request[kSecMatchLimit as String] = kSecMatchLimitOne
                var result: CFTypeRef?
                let status = SecItemCopyMatching(request as CFDictionary, &result)
                if status == errSecItemNotFound { return nil }
                guard status == errSecSuccess, let data = result as? Data else { throw failure(status) }
                return data
            },
            write: { account, data in
                let key = query(account)
                let update = [kSecValueData as String: data]
                let result = SecItemUpdate(key as CFDictionary, update as CFDictionary)
                if result == errSecSuccess { return }
                guard result == errSecItemNotFound else { throw failure(result) }
                var item = key
                item[kSecValueData as String] = data
                item[kSecAttrAccessible as String] = kSecAttrAccessibleWhenUnlockedThisDeviceOnly
                let added = SecItemAdd(item as CFDictionary, nil)
                if added == errSecSuccess { return }
                if added == errSecDuplicateItem {
                    let retried = SecItemUpdate(key as CFDictionary, update as CFDictionary)
                    guard retried == errSecSuccess else { throw failure(retried) }
                    return
                }
                throw failure(added)
            },
            remove: { account in
                let result = SecItemDelete(query(account) as CFDictionary)
                guard result == errSecSuccess || result == errSecItemNotFound else { throw failure(result) }
            }
        ))
    }
}
// End Rotom session storage.

enum PlanProbe {
    typealias Connection = RotomPlanSession
    private static func makeSession() -> URLSession {
        let setup = URLSessionConfiguration.ephemeral
        setup.timeoutIntervalForRequest = 35
        setup.timeoutIntervalForResource = 55
        setup.httpShouldSetCookies = false
        return URLSession(configuration: setup, delegate: NoRedirect(), delegateQueue: nil)
    }
    static func connect(attempt: PlanAttempt, code: String, clientID: String) async throws -> Connection {
        let session = makeSession()
        defer { session.invalidateAndCancel() }
        var exchange = URLRequest(url: URL(string: "https://auth.openai.com/api/accounts/oauth/token")!)
        exchange.httpMethod = "POST"
        exchange.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        let args = [
            "grant_type": "authorization_code", "client_id": clientID, "code": code,
            "redirect_uri": attempt.redirect, "code_verifier": attempt.verifier,
            "resource": "https://api.openai.com/v1"
        ]
        let unreserved = CharacterSet(charactersIn: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-._~")
        exchange.httpBody = Data(args.map { pair in
            pair.key + "=" + (pair.value.addingPercentEncoding(withAllowedCharacters: unreserved) ?? "")
        }.joined(separator: "&").utf8)
        let token = try await json(session, exchange, stage: "Authorization exchange")
        let granted = Set((token["scope"] as? String ?? "").split(separator: " ").map(String.init))
        guard granted.contains("chatgpt.tokens.use.direct"), granted.contains("resource.invoke"),
              (token["token_type"] as? String)?.lowercased() == "bearer",
              let identity = token["id_token"] as? String, let access = token["access_token"] as? String,
              !access.isEmpty, let expiresIn = token["expires_in"] as? Double, expiresIn.isFinite, expiresIn > 30 else { throw ProbeFailure("The account didn’t grant ChatGPT plan access.") }
        let expiry = Date().addingTimeInterval(expiresIn - 20)
        try await checkID(identity, nonce: attempt.nonce, audience: clientID, session: session)

        var models = URLRequest(url: URL(string: "https://api.openai.com/v1/models")!)
        models.setValue("Bearer " + access, forHTTPHeaderField: "Authorization")
        let catalog = try await json(session, models, stage: "Model discovery")
        let listed = (catalog["models"] as? [[String: Any]] ?? []).compactMap { row -> String? in
            guard row["visibility"] as? String == "list" else { return nil }
            return row["slug"] as? String
        }
        guard let model = listed.first(where: { $0.localizedCaseInsensitiveContains("mini") }) ?? listed.first
        else { throw ProbeFailure("No model was available for this local test.") }

        return Connection(access: access, model: model, expiry: expiry)
    }

    static func ask(_ connection: Connection, prompt: String, previous: [[String: String]]) async throws -> String {
        guard connection.isUsable() else { throw ProbeFailure("Your ChatGPT session expired. Connect again.", reconnect: true) }
        let session = makeSession()
        defer { session.invalidateAndCancel() }
        var request = URLRequest(url: URL(string: "https://api.openai.com/v1/responses")!)
        request.httpMethod = "POST"
        request.setValue("Bearer " + connection.access, forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("text/event-stream", forHTTPHeaderField: "Accept")
        request.httpBody = try JSONSerialization.data(withJSONObject: [
            "model": connection.model, "store": false, "stream": true,
            "input": previous + [["role": "user", "content": prompt]]
        ])
        let (body, response) = try await session.bytes(for: request)
        if (response as? HTTPURLResponse)?.statusCode == 401 {
            throw ProbeFailure("Your ChatGPT connection expired. Please connect again.", reconnect: true)
        }
        try checkHTTP(response, stage: "Plan inference")
        try PlanStream.checkContentType((response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Type"))
        var parser = PlanStream()
        for try await byte in body {
            try Task.checkCancellation()
            if let result = try parser.feed(byte) { return result }
        }
        throw ProbeFailure("ChatGPT’s reply ended before it finished. Please try again.")
    }

    private static func checkHTTP(_ response: URLResponse, stage: String) throws {
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw ProbeFailure("\(stage) did not succeed (HTTP \((response as? HTTPURLResponse)?.statusCode ?? 0)).")
        }
    }

    private static func json(_ session: URLSession, _ request: URLRequest, stage: String) async throws -> [String: Any] {
        let (data, response) = try await session.data(for: request)
        try checkHTTP(response, stage: stage)
        guard data.count < 2_000_000, let object = try JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            throw ProbeFailure("\(stage) returned an unexpected response.")
        }
        return object
    }

    private static func checkID(_ jwt: String, nonce: String, audience: String, session: URLSession) async throws {
        func invalid() -> ProbeFailure { ProbeFailure("OpenAI’s identity token could not be verified.") }
        let fields = jwt.split(separator: ".", omittingEmptySubsequences: false).map(String.init)
        guard jwt.utf8.count < 65_536, fields.count == 3,
              let headerData = Data(urlBase64: fields[0]), let payload = Data(urlBase64: fields[1]),
              let signature = Data(urlBase64: fields[2]),
              let header = try JSONSerialization.jsonObject(with: headerData) as? [String: Any],
              let claims = try JSONSerialization.jsonObject(with: payload) as? [String: Any],
              let kid = header["kid"] as? String, let alg = header["alg"] as? String, ["RS256", "ES256"].contains(alg) else { throw invalid() }
        let issuer = "https://auth.openai.com"
        let metadata = try await json(session, URLRequest(url: URL(string: issuer + "/.well-known/openid-configuration")!),
                                      stage: "OpenAI identity discovery")
        guard metadata["issuer"] as? String == issuer, let keyURL = metadata["jwks_uri"] as? String,
              let url = URL(string: keyURL), url.scheme == "https", url.host == "auth.openai.com",
              url.port == nil, url.user == nil, url.password == nil else { throw invalid() }
        let jwks = try await json(session, URLRequest(url: url), stage: "OpenAI identity keys")
        let keys = (jwks["keys"] as? [[String: Any]] ?? []).filter { ($0["kid"] as? String) == kid }
        guard keys.count == 1, let key = keys.first,
              (key["use"] == nil || key["use"] as? String == "sig"),
              (key["alg"] == nil || key["alg"] as? String == alg) else { throw invalid() }
        let message = Data((fields[0] + "." + fields[1]).utf8)
        let verified: Bool
        if alg == "RS256", key["kty"] as? String == "RSA",
           let n = key["n"] as? String, let e = key["e"] as? String,
           let modulus = Data(urlBase64: n), let exponent = Data(urlBase64: e),
           (256...1024).contains(modulus.count), (1...8).contains(exponent.count) {
            let attributes = [kSecAttrKeyType: kSecAttrKeyTypeRSA, kSecAttrKeyClass: kSecAttrKeyClassPublic] as CFDictionary
            guard let publicKey = SecKeyCreateWithData(sequence(integer(modulus) + integer(exponent)) as CFData, attributes, nil)
            else { throw invalid() }
            verified = SecKeyVerifySignature(publicKey, .rsaSignatureMessagePKCS1v15SHA256, message as CFData, signature as CFData, nil)
        } else if alg == "ES256", key["kty"] as? String == "EC", key["crv"] as? String == "P-256",
                  let x = key["x"] as? String, let y = key["y"] as? String,
                  let xb = Data(urlBase64: x), let yb = Data(urlBase64: y), xb.count == 32, yb.count == 32 {
            let publicKey = try P256.Signing.PublicKey(x963Representation: Data([4]) + xb + yb)
            let sig = try P256.Signing.ECDSASignature(rawRepresentation: signature)
            verified = publicKey.isValidSignature(sig, for: message)
        } else { throw invalid() }
        let audiences = claims["aud"] as? [String] ?? (claims["aud"] as? String).map { [$0] } ?? []
        let now = Date().timeIntervalSince1970
        guard verified, claims["iss"] as? String == issuer, audiences.contains(audience),
              (audiences.count == 1 && claims["azp"] == nil || claims["azp"] as? String == audience),
              let exp = claims["exp"] as? Double, exp > now,
              claims["nbf"] == nil || (claims["nbf"] as? Double ?? .infinity) <= now + 30,
              claims["nonce"] as? String == nonce, let sub = claims["sub"] as? String, !sub.isEmpty
        else { throw invalid() }
    }

    private static func length(_ n: Int) -> Data {
        if n < 128 { return Data([UInt8(n)]) }
        let bytes = n > 255 ? [UInt8(n >> 8), UInt8(n & 255)] : [UInt8(n)]
        return Data([128 + UInt8(bytes.count)] + bytes)
    }

    private static func integer(_ payload: Data) -> Data {
        var value = Data(payload.drop(while: { $0 == 0 }))
        if value.isEmpty || value.first! >= 128 { value.insert(0, at: 0) }
        return Data([2]) + length(value.count) + value
    }

    private static func sequence(_ payload: Data) -> Data {
        Data([48]) + length(payload.count) + payload
    }
}

@MainActor
final class PersonalChatGPT: NSObject, ASWebAuthenticationPresentationContextProviding {
    private var running = false
    private var connection: PlanProbe.Connection?
    private var onConnect: ((Any?, String?) -> Void)?
    private var asking = false
    private var askTask: Task<Void, Never>?
    private var gameProfile: String?
    private let sessionVault = RotomSessionVault.keychain
    private var rejectedProfiles: Set<String> = []

    func handle(_ body: [String: Any], reply: @escaping (Any?, String?) -> Void) {
        guard let profile = body["profile"] as? String, (7...128).contains(profile.utf8.count),
              (profile.hasPrefix("local:") && profile.utf8.count > 6)
                || (profile.hasPrefix("online:") && profile.utf8.count > 7),
              let action = body["action"] as? String else {
            reply(nil, "Choose a Rivals profile before connecting ChatGPT."); return
        }
        // A ChatGPT grant belongs only to this installation and the Rivals profile
        // that connected it. The profile key is never sent to OpenAI; the local vault indexes by its digest.
        if profile != gameProfile {
            guard action == "status" || action == "connect" else {
                reply(nil, "Connect ChatGPT for this Rivals profile."); return
            }
            if running { finish("Rivals profile changed. Please connect again.") }
            askTask?.cancel()
            connection = nil
            gameProfile = profile
        }
        if connection?.isUsable() == false { connection = nil }
        if connection == nil, !running, !rejectedProfiles.contains(profile), action == "status" || action == "connect" {
            do { connection = try sessionVault.restore(for: profile) }
            catch { reply(nil, error.localizedDescription); return }
        }
        let connected = connection != nil
        switch action {
        case "status":
            reply(["connected": connected], nil)
        case "disconnect":
            guard !asking, !running else { reply(nil, "Please wait for the current request."); return }
            do { try sessionVault.remove(for: profile) }
            catch { reply(nil, error.localizedDescription); return }
            connection = nil
            rejectedProfiles.remove(profile)
            reply(["connected": false], nil)
        case "connect":
            guard !running, !asking else { reply(nil, "Please wait for the current request."); return }
            if connected { reply(["connected": true], nil); return }
            onConnect = reply
            start()
        case "cancelAsk":
            askTask?.cancel()
            reply(["canceled": true], nil)
        case "ask":
            guard body["consent"] as? Bool == true,
                  let prompt = body["prompt"] as? String, (1...24_000).contains(prompt.utf8.count),
                  let history = body["history"] as? [[String: String]], history.count <= 8, history.count % 2 == 0,
                  history.reduce(0, { $0 + ($1["content"]?.utf8.count ?? 0) }) <= 80_000,
                  history.enumerated().allSatisfy({ ix, row in
                      row.count == 2 && row["role"] == (ix % 2 == 0 ? "user" : "assistant") &&
                      (1...24_000).contains(row["content"]?.utf8.count ?? 0)
                  }) else { reply(nil, "Invalid or oversized build request."); return }
            guard !asking, !running, let connection else {
                reply(nil, "Connect ChatGPT before asking for a build."); return
            }
            asking = true
            askTask = Task {
                defer { asking = false; askTask = nil }
                do {
                    let result = try await PlanProbe.ask(connection, prompt: prompt, previous: history)
                    try Task.checkCancellation()
                    reply(["reply": result], nil)
                } catch {
                    if !Task.isCancelled, gameProfile == profile, (error as? ProbeFailure)?.reconnect == true {
                        self.connection = nil
                        self.rejectedProfiles.insert(profile)
                        try? self.sessionVault.remove(for: profile)
                    }
                    reply(nil, Task.isCancelled ? "Stopped." : ((error as? ProbeFailure)?.message ?? "The on-device ChatGPT request didn’t finish."))
                }
            }
        default: reply(nil, "Unknown ChatGPT action.")
        }
    }
    private var listener: NWListener?
    private var session: ASWebAuthenticationSession?
    private var timeout: Task<Void, Never>?
    private var browserCallbackSeen = false
    private var state = ""
    private var startToken = ""
    private var attempt: PlanAttempt?
    private var credential: (code: String, clientID: String)?
    private var denied = false
    private var inference: Task<Void, Never>?
    private var generation = UUID()

    private func start() {
        guard !running else { return }
        generation = UUID()
        denied = false
        running = true
        state = UUID().uuidString
        startToken = UUID().uuidString
        browserCallbackSeen = false
        do {
            let params = NWParameters.tcp
            params.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: .any)
            let server = try NWListener(using: params)
            listener = server
            server.stateUpdateHandler = { [weak self, weak server] next in
                Task { @MainActor in
                    guard let self, let server, self.listener === server else { return }
                    switch next {
                    case .ready:
                        guard let port = server.port else { return self.finish("Could not bind the local browser callback.") }
                        self.presentBrowser(port: port.rawValue)
                    case .failed: self.finish("iOS could not start the loopback listener.")
                    default: break
                    }
                }
            }
            server.newConnectionHandler = { [weak self, weak server] connection in
                Task { @MainActor in
                    guard let self, let server, self.listener === server else { connection.cancel(); return }
                    self.receive(connection)
                }
            }
            server.start(queue: .main)
            timeout = Task { [weak self] in
                do { try await Task.sleep(nanoseconds: 180_000_000_000) } catch { return }
                self?.finish("The browser did not complete the local callback.")
            }
        } catch {
            finish("iOS could not start a listener bound to 127.0.0.1.")
        }
    }

    func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
        UIApplication.shared.connectedScenes.compactMap { ($0 as? UIWindowScene)?.keyWindow }.first ?? ASPresentationAnchor()
    }

    private func presentBrowser(port: UInt16) {
        guard let request = try? PlanAttempt(port: port, state: state), let url = request.authorizationURL else {
            return finish("Could not prepare secure local sign-in.")
        }
        attempt = request
        let current = generation
        let web = ASWebAuthenticationSession(url: url, callbackURLScheme: "rivals-personal-return") { [weak self] url, _ in
            Task { @MainActor in
                guard let self, self.running, current == self.generation else { return }
                guard self.browserCallbackSeen, let url, url.scheme == "rivals-personal-return", url.host == "complete",
                      URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first?.value == self.startToken else {
                    return self.finish("The browser closed without a verified return to the app.")
                }
                if self.denied { return self.finish("ChatGPT plan access was declined. Nothing was saved.") }
                guard let attempt = self.attempt, let credential = self.credential else {
                    return self.finish("ChatGPT did not return a complete authorization.")
                }
                self.listener?.cancel()
                self.listener = nil
                self.inference = Task {
                    do {
                        let result = try await PlanProbe.connect(attempt: attempt, code: credential.code, clientID: credential.clientID)
                        guard !Task.isCancelled, current == self.generation, let profile = self.gameProfile else { return }
                        try self.sessionVault.save(result, for: profile)
                        self.rejectedProfiles.remove(profile)
                        self.connection = result
                        self.finish(nil)
                    } catch {
                        guard !Task.isCancelled, current == self.generation else { return }
                        self.finish((error as? ProbeFailure)?.message ?? "The secure local request did not finish.")
                    }
                }
            }
        }
        web.presentationContextProvider = self
        web.prefersEphemeralWebBrowserSession = true
        session = web
        if !web.start() { finish("iOS declined to open the browser for this local test.") }
    }

    private func receive(_ connection: NWConnection) {
        connection.start(queue: .main)
        receiveHeader(connection, buffer: Data(), attemptID: generation)
    }

    private func receiveHeader(_ connection: NWConnection, buffer: Data, attemptID: UUID) {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16_384 - buffer.count) { [weak self] data, _, ended, error in
            Task { @MainActor in
                guard let self, self.running, self.generation == attemptID, error == nil,
                      let data, !data.isEmpty else { connection.cancel(); return }
                let all = buffer + data
                guard let end = all.range(of: Data([13, 10])) else {
                    if !ended, all.count < 16_384 {
                        self.receiveHeader(connection, buffer: all, attemptID: attemptID)
                    } else { connection.cancel() }
                    return
                }
                guard let first = String(data: all.prefix(upTo: end.lowerBound), encoding: .utf8) else {
                    connection.cancel(); return
                }
                let words = first.split(separator: " ")
                guard words.count == 3, words[0] == "GET", words[1].hasPrefix("/"),
                      let request = URLComponents(string: String(words[1])),
                      request.host == nil, request.fragment == nil else { connection.cancel(); return }
                let params = request.queryItems ?? []
                guard request.path == "/auth/callback", !self.browserCallbackSeen,
                      params.filter({ $0.name == "state" }).map(\.value) == [self.state] else {
                    self.reply(connection, status: "400 Bad Request", body: "Invalid callback.")
                    return
                }
                let codes = params.filter { $0.name == "code" }.compactMap(\.value)
                let failures = params.filter { $0.name == "error" }.compactMap(\.value)
                let clients = params.filter { $0.name == "client_id" }.compactMap(\.value)
                if failures == ["access_denied"], codes.isEmpty {
                    self.denied = true
                } else if failures.isEmpty, codes.count == 1, clients.count == 1,
                          !codes[0].isEmpty, codes[0].utf8.count < 4096,
                          clients[0].range(of: #"^oaiapp_[A-Za-z0-9_-]{3,120}$"#, options: .regularExpression) != nil {
                    self.credential = (codes[0], clients[0])
                } else {
                    return self.reply(connection, status: "400 Bad Request", body: "Authorization was incomplete. Return to the test and try again.")
                }
                self.browserCallbackSeen = true
                let ret = "rivals-personal-return://complete?id=\(self.startToken)"
                self.reply(connection, status: "302 Found", headers: "Location: \(ret)\r\n",
                           body: "<html><body><a href=\"\(ret)\">Return to Rivals</a></body></html>")
            }
        }
    }

    private func reply(_ connection: NWConnection, status: String, headers: String = "", body: String = "") {
        let response = "HTTP/1.1 \(status)\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nContent-Type: text/html; charset=utf-8\r\nConnection: close\r\n\(headers)Content-Length: \(body.utf8.count)\r\n\r\n\(body)"
        connection.send(content: Data(response.utf8), completion: .contentProcessed { _ in connection.cancel() })
    }

    private func finish(_ message: String?) {
        let reply = onConnect
        onConnect = nil
        running = false
        generation = UUID()
        inference?.cancel()
        inference = nil
        attempt = nil
        credential = nil
        timeout?.cancel()
        timeout = nil
        listener?.cancel()
        listener = nil
        session?.cancel()
        session = nil
        state = ""
        startToken = ""
        if let message { reply?(nil, message) } else { reply?(["connected": true], nil) }
    }
}
#endif

// Use a genuine UIKit text view for Messages, not WKWebView's form-field
// responder (which inserts the previous/next/Done accessory bar). The OS
// supplies its own keyboard, rounded corners, predictions and dictation.
@MainActor
final class RivalsMessageEditor: NSObject, UITextViewDelegate, UIGestureRecognizerDelegate {
    private weak var web: WKWebView?
    private var editor: UITextView?
    private var sendTarget: UIButton?
    private var edgeBack: UIPanGestureRecognizer?
    private var id: String?
    private var maximum = 1000
    private var multiline = true

    private func event(_ type: String, text: String? = nil, id: String, web: WKWebView) {
        var payload: [String: Any] = ["type": type, "id": id]
        if let text { payload["text"] = text }
        guard let data = try? JSONSerialization.data(withJSONObject: payload),
              let json = String(data: data, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:message-editor',{detail:\(json)}));")
    }

    func close(notify: Bool = true) {
        let field = editor, old = id, target = web
        sendTarget?.removeFromSuperview()
        sendTarget = nil
        if let edgeBack { edgeBack.view?.removeGestureRecognizer(edgeBack) }
        edgeBack = nil
        editor = nil; id = nil; web = nil
        // UIKit may commit an IME composition when it relinquishes focus.
        // Deliver that final text before JS navigates away from the draft.
        field?.delegate = nil
        field?.resignFirstResponder()
        let finalText = field.map { String($0.text.prefix(maximum)) }
        field?.removeFromSuperview()
        if let old, let target {
            target.evaluateJavaScript("if(document.documentElement.dataset.rivalsMessageEditorId===\(String(reflecting:old))){delete document.documentElement.dataset.rivalsMessageEditor;delete document.documentElement.dataset.rivalsMessageEditorId;}")
            if notify { event("closed", text: finalText, id: old, web: target) }
        }
    }

    func handle(_ payload: [String: Any], web: WKWebView) {
        guard let token = payload["id"] as? String, UUID(uuidString: token) != nil,
              let action = payload["action"] as? String else { return }
        if action == "open" {
            close()
            guard let parent = web.superview, web.window?.isKeyWindow == true else {
                event("failed", id: token, web: web); return
            }
            let field = UITextView(frame: .zero)
            self.web = web; self.id = token; self.editor = field
            maximum = min(1000, max(1, payload["maxLength"] as? Int ?? 1000))
            multiline = payload["multiline"] as? Bool ?? true
            field.text = String((payload["text"] as? String ?? "").prefix(maximum))
            field.delegate = self
            field.backgroundColor = .clear
            field.textContainer.lineFragmentPadding = 0
            field.textContainer.widthTracksTextView = true
            field.autocorrectionType = .yes
            field.spellCheckingType = .yes
            field.autocapitalizationType = multiline ? .sentences : .none
            field.returnKeyType = multiline ? .default : .done
            field.keyboardType = .default
            field.keyboardAppearance = payload["dark"] as? Bool == true ? .dark : .light
            field.inputAccessoryView = nil
            field.accessibilityLabel = multiline ? "Message" : (payload["maxLength"] as? Int == 250 ? "Search conversations" : "Text entry")
            field.isScrollEnabled = true
            parent.addSubview(field)
            layout(payload, web: web, field: field)
            web.evaluateJavaScript("document.documentElement.dataset.rivalsMessageEditor='active';document.documentElement.dataset.rivalsMessageEditorId=\(String(reflecting:token));")
            // The completed WebKit touch may still be unwinding its responder
            // transaction. Attach first, then request UIKit first responder on
            // the next main-queue turn rather than competing with that touch.
            DispatchQueue.main.async { [weak self, weak field, weak web] in
                guard let self, let field, let web, self.editor === field, self.id == token else { return }
                if field.becomeFirstResponder() {
                    self.installEdgeBack(on: parent, web: web)
                    self.event("opened", id: token, web: web)
                } else {
                    self.close(notify: false); self.event("failed", id: token, web: web)
                }
            }
        } else if action == "transfer" {
            // Navigation within Messages can change what the keyboard edits
            // without resigning first responder. Retarget the existing UIKit
            // view to the inbox search rather than close/open (which briefly
            // hides the keyboard and shifts WebKit's viewport).
            guard let previous = payload["previousId"] as? String,
                  previous == id, self.web === web, let field = editor,
                  field.isFirstResponder else {
                event("failed", id: token, web: web); return
            }
            if field.markedTextRange != nil { field.unmarkText() }
            let finalText = String(field.text.prefix(maximum))
            // Commit the original conversation's final text under its old ID.
            // All subsequent callbacks belong to the search session.
            self.id = token
            maximum = min(1000, max(1, payload["maxLength"] as? Int ?? 250))
            multiline = payload["multiline"] as? Bool ?? false
            field.text = String((payload["text"] as? String ?? "").prefix(maximum))
            field.selectedRange = NSRange(location: field.text.utf16.count, length: 0)
            field.autocapitalizationType = multiline ? .sentences : .none
            field.returnKeyType = multiline ? .default : .done
            field.accessibilityLabel = multiline ? "Message" : "Search conversations"
            layout(payload, web: web, field: field)
            web.evaluateJavaScript("document.documentElement.dataset.rivalsMessageEditor='active';document.documentElement.dataset.rivalsMessageEditorId=\(String(reflecting:token));")
            event("transferred", text: finalText, id: previous, web: web)
            event("opened", id: token, web: web)
        } else if token == id, let field = editor {
            switch action {
            case "layout": layout(payload, web: web, field: field)
            case "value":
                if field.text == payload["expected"] as? String,
                   let text = payload["text"] as? String { field.text = String(text.prefix(maximum)) }
            case "close": close()
            default: break
            }
        }
    }
    // While UIKit owns the keyboard, also own the physical edge gesture.
    // Sending that touch through WKWebView first can transfer first responder
    // to WebKit before JavaScript has a chance to retarget the editor.
    private func installEdgeBack(on parent: UIView, web: WKWebView) {
        let gesture = UIPanGestureRecognizer(target: self, action: #selector(nativeEdgeBack(_:)))
        // Accept the same 28-point gutter as the web gesture rather than
        // the much narrower system edge (which can miss a normal swipe).
        gesture.minimumNumberOfTouches = 1
        gesture.maximumNumberOfTouches = 1
        gesture.delegate = self
        gesture.delaysTouchesBegan = true
        gesture.cancelsTouchesInView = true
        parent.addGestureRecognizer(gesture)
        edgeBack = gesture
    }
    func gestureRecognizer(_ gestureRecognizer: UIGestureRecognizer, shouldReceive touch: UITouch) -> Bool {
        guard gestureRecognizer === edgeBack, let editor, editor.isFirstResponder, let web else { return false }
        let x = touch.location(in: web).x
        return x >= 0 && x <= 28 && touch.view?.isDescendant(of: editor) != true
    }
    func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
        guard gestureRecognizer === edgeBack, editor?.isFirstResponder == true,
              let pan = gestureRecognizer as? UIPanGestureRecognizer else { return false }
        let velocity = pan.velocity(in: pan.view)
        let translation = pan.translation(in: pan.view)
        let direction = abs(velocity.x) > 1 ? velocity : translation
        return direction.x > 0 && direction.x > abs(direction.y) * 1.5
    }
    @objc private func nativeEdgeBack(_ gesture: UIPanGestureRecognizer) {
        guard gesture.state == .ended, editor?.isFirstResponder == true,
              let web, let id else { return }
        let distance = gesture.translation(in: gesture.view).x
        guard distance >= min(100, web.bounds.width * 0.28) else { return }
        event("edge-back", id: id, web: web)
    }
    private func layout(_ payload: [String: Any], web: WKWebView, field: UITextView) {
        guard let parent = web.superview,
              let x = payload["x"] as? Double, let y = payload["y"] as? Double,
              let width = payload["width"] as? Double, let height = payload["height"] as? Double,
              let viewport = payload["viewportWidth"] as? Double, viewport > 0,
              [x,y,width,height,viewport].allSatisfy({ $0.isFinite }), width>0, height>0 else { return }
        let scale = web.bounds.width / CGFloat(viewport)
        let rect = CGRect(x: CGFloat(x)*scale,y: CGFloat(y)*scale,width: CGFloat(width)*scale,height: CGFloat(height)*scale)
        field.frame = web.convert(rect, to: parent)
        layoutSendTarget(payload, web: web, parent: parent, scale: scale)
        let fontSize = CGFloat(payload["fontSize"] as? Double ?? 16)*scale
        field.font = .systemFont(ofSize: min(32,max(12,fontSize)))
        let padding = payload["padding"] as? [Double] ?? [10,12,10,12]
        if padding.count == 4 {
            field.textContainerInset = UIEdgeInsets(top: CGFloat(padding[0])*scale,left: CGFloat(padding[3])*scale,bottom: CGFloat(padding[2])*scale,right: CGFloat(padding[1])*scale)
        }
        if let color = payload["color"] as? String {
            let values = color.split(whereSeparator: { !($0.isNumber || $0 == ".") }).compactMap { Double($0) }
            if values.count >= 3 {
                field.textColor = UIColor(red: CGFloat(values[0]/255),green: CGFloat(values[1]/255),blue: CGFloat(values[2]/255),alpha: 1)
            }
        }
    }
    // UIKit handles a transparent hit target over the app's visible Send
    // button while editing. Tapping another WKWebView control can otherwise
    // end native text editing before JS receives the click. The target
    // neither changes the first responder nor draws a second button.
    private func layoutSendTarget(_ payload: [String: Any], web: WKWebView, parent: UIView, scale: CGFloat) {
        guard multiline, let send = payload["sendButton"] as? [String: Any],
              let x = send["x"] as? Double, let y = send["y"] as? Double,
              let width = send["width"] as? Double, let height = send["height"] as? Double,
              [x,y,width,height].allSatisfy({ $0.isFinite }), width > 0, height > 0 else {
            sendTarget?.removeFromSuperview()
            sendTarget = nil
            return
        }
        let control: UIButton
        if let sendTarget {
            control = sendTarget
        } else {
            control = UIButton(type: .custom)
            control.backgroundColor = .clear
            // The semantic Send button stays in WebKit for accessibility;
            // this native overlay only forwards direct touch.
            control.isAccessibilityElement = false
            control.accessibilityElementsHidden = true
            control.addTarget(self, action: #selector(sendFromEditor), for: .touchUpInside)
            parent.addSubview(control)
            sendTarget = control
        }
        control.frame = web.convert(CGRect(x: CGFloat(x)*scale, y: CGFloat(y)*scale,
            width: CGFloat(width)*scale, height: CGFloat(height)*scale), to: parent)
        control.isEnabled = send["enabled"] as? Bool ?? false
    }
    @objc private func sendFromEditor() {
        guard let editor, let id, let web, sendTarget?.isEnabled == true else { return }
        if editor.markedTextRange != nil { editor.unmarkText() }
        event("send", text: String(editor.text.prefix(maximum)), id: id, web: web)
    }
    func textViewDidChange(_ textView: UITextView) {
        guard textView === editor, let id, let web else { return }
        // Do not interrupt composing characters from an IME.
        if textView.markedTextRange == nil && textView.text.count > maximum {
            textView.text = String(textView.text.prefix(maximum))
        }
        event("text", text: textView.text, id: id, web: web)
    }
    func textView(_ textView: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
        if !multiline && text == "\n" { close(); return false }
        return true
    }
    func textViewDidEndEditing(_ textView: UITextView) {
        if textView === editor { close() }
    }
}

// While the full-screen planner is open, only its transcript should scroll.
// UIKit's keyboard focus may pan the outer WKWebView even when CSS locks the document.
@MainActor
final class RotomKeyboardViewport: NSObject {
    private weak var webView: WKWebView?
    private var offset: NSKeyValueObservation?
    private var originalBounces: Bool?

    func setActive(_ active: Bool, webView: WKWebView) {
        if active {
            guard self.webView == nil else { return }
            self.webView = webView
            originalBounces = webView.scrollView.bounces
            webView.scrollView.bounces = false
            offset = webView.scrollView.observe(\.contentOffset, options: [.new]) { [weak self] _, _ in
                DispatchQueue.main.async { [weak self] in self?.pin() }
            }
            let center = NotificationCenter.default
            center.addObserver(self, selector: #selector(keyboardChanged(_:)), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
            center.addObserver(self, selector: #selector(keyboardChanged(_:)), name: UIResponder.keyboardDidChangeFrameNotification, object: nil)
            center.addObserver(self, selector: #selector(keyboardChanged(_:)), name: UIResponder.keyboardWillHideNotification, object: nil)
            pin()
        } else if self.webView === webView {
            let restore = originalBounces
            self.webView = nil
            offset = nil
            originalBounces = nil
            if let restore { webView.scrollView.bounces = restore }
            NotificationCenter.default.removeObserver(self)
        }
    }

    private func pin() {
        guard let scroll = webView?.scrollView else { return }
        let resting = CGPoint(x: -scroll.adjustedContentInset.left, y: -scroll.adjustedContentInset.top)
        guard abs(scroll.contentOffset.x - resting.x) > 0.5 || abs(scroll.contentOffset.y - resting.y) > 0.5 else { return }
        scroll.setContentOffset(resting, animated: false)
    }

    @objc private func keyboardChanged(_ notification: Notification) {
        guard let web = webView, let window = web.window else { return }
        var height = 0.0
        if notification.name != UIResponder.keyboardWillHideNotification,
           let screenFrame = (notification.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue {
            let keyboard = window.screen.coordinateSpace.convert(screenFrame, to: web)
            let bounds = web.bounds
            if keyboard.maxY >= bounds.maxY - 8 && keyboard.intersects(bounds) && keyboard.width >= bounds.width * 0.7 {
                height = max(0, bounds.maxY - keyboard.minY)
            }
        }
        let visibleHeight = max(1, Int((web.bounds.height - height).rounded(.down)))
        web.evaluateJavaScript("window.dispatchEvent(new CustomEvent('rivals:rotom-keyboard', {detail:{height:\(visibleHeight), open:\(height > 0)}}));")
        pin()
    }
}

// Rotom's local provider intentionally uses the on-device model only.
@MainActor
final class RivalsAppleIntelligence {
    private var task: Task<Void, Never>?

    func handle(_ body: [String: Any], reply: @escaping (Any?, String?) -> Void) {
        guard let action = body["action"] as? String else {
            reply(nil, "Invalid on-device Rotom request."); return
        }
        if action == "cancelAsk" {
            task?.cancel()
            reply(["canceled": true], nil)
            return
        }
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            let status = Self.modelStatus()
            if action == "status" { reply(status, nil); return }
            guard status["available"] as? Bool == true else {
                reply(nil, "Apple Intelligence isn’t ready on this iPhone."); return
            }
            guard action == "ask", body["consent"] as? Bool == true,
                  let prompt = body["prompt"] as? String, (1...7_000).contains(prompt.utf8.count) else {
                reply(nil, "Invalid or oversized on-device Rotom request."); return
            }
            guard task == nil else { reply(nil, "Please wait for the current request."); return }
            task = Task {
                defer { task = nil }
                do {
                    let session = LanguageModelSession(model: .default, instructions: """
                        You are Rotom, a concise Pokémon Rivals coach. Use only Generation 4 and the supplied game data.
                        Do not assume ownership or unlocks, invent IDs, or claim to save or change anything.
                        Use null when no complete recommendation exists. Offer short tactical advice in the message.
                        """)
                    let response = try await session.respond(to: Prompt(prompt), generating: RotomLocalReply.self)
                    try Task.checkCancellation()
                    let json = try JSONEncoder().encode(response.content)
                    guard json.count <= 6_000 else {
                        reply(nil, "That answer was too long. Try a shorter question."); return
                    }
                    reply(["reply": String(decoding: json, as: UTF8.self)], nil)
                } catch LanguageModelSession.GenerationError.exceededContextWindowSize {
                    reply(nil, "That’s too much for on-device Rotom at once. Try a shorter question or fewer Pokémon.")
                } catch {
                    reply(nil, Task.isCancelled ? "Stopped." : "Apple Intelligence couldn’t answer this time. Try rephrasing your question.")
                }
            }
            return
        }
        #endif
        if action == "status" { reply(["available": false, "reason": "unsupported"], nil) }
        else { reply(nil, "On-device Rotom requires Apple Intelligence on iOS 26 or later.") }
    }

    #if canImport(FoundationModels)
    @available(iOS 26.0, *)
    private static func modelStatus() -> [String: Any] {
        switch SystemLanguageModel.default.availability {
        case .available: return ["available": true]
        case .unavailable(.appleIntelligenceNotEnabled): return ["available": false, "reason": "disabled"]
        case .unavailable(.modelNotReady): return ["available": false, "reason": "not_ready"]
        case .unavailable(.deviceNotEligible): return ["available": false, "reason": "unsupported"]
        default: return ["available": false, "reason": "unavailable"]
        }
    }
    #endif
}

#if canImport(FoundationModels)
@available(iOS 26.0, *)
@Generable
struct RotomLocalReply: Encodable {
    @Guide(description: "A brief, conversational answer to the last player question.")
    var message: String
    @Guide(description: "A complete ideal build or team, or null when not requested or not enough candidates.")
    var ideal: RotomLocalPlan?
    @Guide(description: "A complete build or team using only available moves and items, or null.")
    var proposal: RotomLocalPlan?
    @Guide(description: "Only when requested by setup, up to three Pokémon to consider catching. Otherwise omit.")
    var suggestions: [RotomLocalSuggestion]?
}

@available(iOS 26.0, *)
@Generable
struct RotomLocalSuggestion: Encodable {
    @Guide(description: "The Pokémon species name.")
    var species: String
    @Guide(description: "Why this Pokémon could fit, in one short sentence.")
    var reason: String
}

@available(iOS 26.0, *)
@Generable
struct RotomLocalPlan: Encodable {
    @Guide(description: "Suggested preset name, at most 20 characters.")
    var name: String
    @Guide(description: "One set for a build, or two to four for a team.")
    var members: [RotomLocalMember]
}

@available(iOS 26.0, *)
@Generable
struct RotomLocalMember: Encodable {
    @Guide(description: "Candidate reference exactly as listed, e.g. P1.")
    var ref: String
    @Guide(description: "A short name for the set, at most 20 characters.")
    var name: String
    @Guide(description: "One to four distinct exact move IDs from this candidate’s list.")
    var moves: [String]
    @Guide(description: "Exact held item ID from the supplied choices, or null for no item.")
    var item: String?

    // Unlike a missing field, explicit null means no item to the shared validator.
    func encode(to encoder: Encoder) throws {
        enum Key: String, CodingKey { case ref, name, moves, item }
        var fields = encoder.container(keyedBy: Key.self)
        try fields.encode(ref, forKey: .ref)
        try fields.encode(String(name.prefix(20)), forKey: .name)
        try fields.encode(moves, forKey: .moves)
        let candidate = item?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let empty = ["", "null", "none", "no item", "no held item"]
        try fields.encode(candidate.flatMap { empty.contains($0) ? nil : $0 }, forKey: .item)
    }
}
#endif
