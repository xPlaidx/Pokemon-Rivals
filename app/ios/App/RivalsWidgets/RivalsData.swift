// The summary the app leaves in the shared container (see src/widgets.js), and the timeline made from it.
import SwiftUI
import UIKit
import WidgetKit

let rivalsGroup = "group.dev.rivals.prototype"

struct Snapshot: Decodable {
    struct Incubator: Decodable { var empty: Bool; var shiny: Bool; var image: String?; var startedAt: Double?; var readyAt: Double? }
    struct Eggs: Decodable { var incubators: [Incubator]; var waiting: Int }
    struct Member: Decodable { var name: String; var level: Int; var image: String }
    struct Expedition: Decodable { var state: String; var area: String; var startedAt: Double; var endsAt: Double; var team: [Member]; var tickets: Int }
    struct Partner: Decodable { var name: String; var species: String; var level: Int; var progress: Double; var shiny: Bool; var image: String; var team: [Member] }
    var signedIn: Bool
    var eggs: Eggs?
    var expedition: Expedition?
    var partner: Partner?

    static func load() -> Snapshot? {
        guard let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: rivalsGroup),
              let data = try? Data(contentsOf: folder.appendingPathComponent("widgets.json")),
              let snapshot = try? JSONDecoder().decode(Snapshot.self, from: data), snapshot.signedIn else { return nil }
        return snapshot
    }

    // Shown in the widget gallery before the app has saved anything.
    static var sample: Snapshot {
        let now = Date().timeIntervalSince1970 * 1000
        let pikachu = "sprites/gen3/pikachu.png"
        return Snapshot(
            signedIn: true,
            eggs: Eggs(incubators: [
                Incubator(empty: false, shiny: false, image: "emerald/eggs/tall-egg.png", startedAt: now - 3_600_000, readyAt: now + 7_200_000),
                Incubator(empty: false, shiny: false, image: "emerald/eggs/tall-egg-rare.png", startedAt: now - 7_200_000, readyAt: now + 86_400_000),
            ], waiting: 2),
            expedition: Expedition(state: "out", area: "Route 1", startedAt: now - 1_800_000, endsAt: now + 5_400_000,
                                   team: [Member(name: "Pikachu", level: 12, image: pikachu)], tickets: 1),
            partner: Partner(name: "Pikachu", species: "Pikachu", level: 12, progress: 0.4, shiny: false, image: pikachu, team: []))
    }
}

func day(_ milliseconds: Double?) -> Date { Date(timeIntervalSince1970: (milliseconds ?? 0) / 1000) }

struct RivalsEntry: TimelineEntry {
    let date: Date
    let snapshot: Snapshot?
}

struct RivalsProvider: TimelineProvider {
    func placeholder(in context: Context) -> RivalsEntry { RivalsEntry(date: Date(), snapshot: Snapshot.sample) }
    func getSnapshot(in context: Context, completion: @escaping (RivalsEntry) -> Void) {
        completion(RivalsEntry(date: Date(), snapshot: Snapshot.load() ?? (context.isPreview ? Snapshot.sample : nil)))
    }
    // One entry now and one at each moment something finishes, so "Ready" appears without opening the app.
    func getTimeline(in context: Context, completion: @escaping (Timeline<RivalsEntry>) -> Void) {
        let now = Date(), snapshot = Snapshot.load()
        var moments = (snapshot?.eggs?.incubators ?? []).filter { !$0.empty }.map { day($0.readyAt) }
        if let trip = snapshot?.expedition, trip.state == "out" { moments.append(day(trip.endsAt)) }
        let later = Array(Set(moments.filter { $0 > now })).sorted()
        let entries = ([now] + later).map { RivalsEntry(date: $0, snapshot: snapshot) }
        completion(Timeline(entries: entries, policy: .after(max(later.last ?? now, now.addingTimeInterval(3600)))))
    }
}

// Pictures are copied beside the summary by the app. Their empty margins are trimmed so small widgets use the space.
private func trimmed(_ image: UIImage) -> UIImage {
    guard let source = image.cgImage else { return image }
    let w = source.width, h = source.height
    var pixels = [UInt8](repeating: 0, count: w * h * 4)
    guard let context = CGContext(data: &pixels, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                                  space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return image }
    context.draw(source, in: CGRect(x: 0, y: 0, width: w, height: h))
    var minX = w, minY = h, maxX = -1, maxY = -1
    for y in 0 ..< h {
        for x in 0 ..< w where pixels[(y * w + x) * 4 + 3] > 8 {
            minX = min(minX, x); maxX = max(maxX, x); minY = min(minY, y); maxY = max(maxY, y)
        }
    }
    guard maxX >= minX, let cut = source.cropping(to: CGRect(x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1)) else { return image }
    return UIImage(cgImage: cut)
}

struct Picture: View {
    let path: String?
    var body: some View {
        if let path, let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: rivalsGroup),
           let image = UIImage(contentsOfFile: folder.appendingPathComponent("images/" + path.replacingOccurrences(of: "/", with: "_")).path) {
            Image(uiImage: trimmed(image)).interpolation(.none).resizable().scaledToFit()
        } else {
            Image(systemName: "circle.dashed").resizable().scaledToFit().foregroundStyle(.secondary).padding(6)
        }
    }
}

// Emerald palette, matching the app's dark theme (--bg #101b17, --accent #daf397).
let ink = Color(red: 0.96, green: 0.98, blue: 0.93)
let soft = Color(red: 0.62, green: 0.74, blue: 0.67)
let sky = Color(red: 0.855, green: 0.953, blue: 0.592)   // the app's lime accent
let gold = Color(red: 1.0, green: 0.82, blue: 0.36)
let forest = Color(red: 0.09, green: 0.19, blue: 0.16)
let night = Color(red: 0.05, green: 0.09, blue: 0.075)

extension View {
    // The game's emerald night behind Home Screen widgets; the Lock Screen draws its own.
    func rivalsBackground(_ screen: String) -> some View {
        containerBackground(for: .widget) {
            ZStack {
                LinearGradient(colors: [forest, night], startPoint: .topLeading, endPoint: .bottomTrailing)
                RadialGradient(colors: [sky.opacity(0.16), .clear], center: .topTrailing, startRadius: 0, endRadius: 190)
                // Gen III menu frame: a thin light border inside the widget edge.
                RoundedRectangle(cornerRadius: 22, style: .continuous).strokeBorder(sky.opacity(0.18), lineWidth: 1.5).padding(5)
            }
        }
        .widgetURL(URL(string: "rivals://open/" + screen))
    }

    // A raised dialog-box panel, like the Gen III menus.
    func rivalsPanel(radius: CGFloat = 14, highlight: Bool = false) -> some View {
        background(
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .fill(LinearGradient(colors: [Color.white.opacity(0.11), Color.white.opacity(0.05)], startPoint: .top, endPoint: .bottom))
        )
        .overlay(
            RoundedRectangle(cornerRadius: radius, style: .continuous)
                .strokeBorder(highlight ? gold.opacity(0.8) : sky.opacity(0.22), lineWidth: highlight ? 1.5 : 1)
        )
    }
}

// Widget heading: a small lime tab with an SF Symbol, in place of plain caption text.
struct Tag: View {
    let symbol: String
    let text: String
    var body: some View {
        HStack(spacing: 4) {
            Image(systemName: symbol).font(.system(size: 9, weight: .bold))
            Text(text.uppercased()).font(.system(size: 10, weight: .heavy, design: .rounded)).tracking(0.6)
        }
        .foregroundStyle(night)
        .padding(.horizontal, 7).padding(.vertical, 3)
        .background(sky, in: Capsule())
    }
}

// Pokémon level badge in the style of the battle name plate.
struct LevelBadge: View {
    let level: Int
    var body: some View {
        Text("Lv\(level)").font(.system(.caption2, design: .rounded).weight(.heavy)).monospacedDigit()
            .foregroundStyle(ink)
            .padding(.horizontal, 6).padding(.vertical, 2)
            .background(Color.black.opacity(0.35), in: Capsule())
            .overlay(Capsule().strokeBorder(sky.opacity(0.35), lineWidth: 1))
    }
}

// A soft ground shadow so sprites look like they stand on the battle field.
struct Platform<Content: View>: View {
    var glow: Color = sky
    @ViewBuilder var content: Content
    var body: some View {
        ZStack(alignment: .bottom) {
            Ellipse().fill(RadialGradient(colors: [glow.opacity(0.35), .clear], center: .center, startRadius: 0, endRadius: 60))
                .frame(height: 22).offset(y: 4)
            content
        }
    }
}

struct OpenAppNote: View {
    @Environment(\.widgetFamily) private var family
    var body: some View {
        switch family {
        case .accessoryInline: Text("Open Rivals")
        case .accessoryCircular: Image(systemName: "arrow.up.forward.app")
        default: VStack(spacing: 6) {
                Image(systemName: "arrow.up.forward.app.fill").font(.title2).foregroundStyle(sky)
                Text("Open Rivals to fill this widget.").font(.caption).multilineTextAlignment(.center).foregroundStyle(soft)
            }
        }
    }
}
