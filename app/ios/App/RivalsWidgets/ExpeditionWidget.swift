// Idle expedition: where the team is and when it is back.
import SwiftUI
import WidgetKit

struct ExpeditionWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: RivalsEntry

    private var trip: Snapshot.Expedition? { entry.snapshot?.expedition }
    private var out: Bool { trip?.state == "out" && day(trip?.endsAt) > entry.date }
    private var back: Bool { trip?.state == "returned" || (trip?.state == "out" && !out) }
    private var range: ClosedRange<Date> {
        let start = day(trip?.startedAt)
        return start...max(day(trip?.endsAt), start.addingTimeInterval(1))
    }
    private var countdown: Text { Text(timerInterval: entry.date...max(day(trip?.endsAt), entry.date), countsDown: true) }
    private var tickets: String { trip?.tickets == 1 ? "1 ticket" : "\(trip?.tickets ?? 0) tickets" }

    var body: some View {
        content.foregroundStyle(ink).rivalsBackground("idle")
    }

    @ViewBuilder private var content: some View {
        if let trip {
            switch family {
            case .accessoryInline:
                if out { Text("Team back in \(countdown)") } else { Text(back ? "Your team is back!" : "No expedition") }
            case .accessoryCircular: circular
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    Text(trip.state == "none" ? "No expedition" : trip.area).font(.headline).lineLimit(1)
                    if out {
                        countdown.monospacedDigit()
                        bar
                    } else {
                        Text(back ? "Your team is back!" : tickets + " ready")
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            case .systemSmall: small(trip)
            case .systemMedium: medium(trip)
            default: large(trip)
            }
        } else {
            OpenAppNote()
        }
    }

    @ViewBuilder private var circular: some View {
        if out {
            ProgressView(timerInterval: range, countsDown: false) { Text("Trip") } currentValueLabel: { Image(systemName: "map.fill") }
                .progressViewStyle(.circular)
        } else {
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: back ? "gift.fill" : "map").font(.title2)
            }
        }
    }

    private var bar: some View {
        ProgressView(timerInterval: range, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }.tint(sky)
    }

    @ViewBuilder private func status(_ trip: Snapshot.Expedition, size: Font) -> some View {
        if out { countdown.font(size.monospacedDigit()).bold() }
        else if back { Text("Team is back!").font(size).bold().foregroundStyle(gold) }
        else { Text("Ready to go").font(size).bold() }
    }

    private func title(_ trip: Snapshot.Expedition) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("Expedition").font(.caption.bold()).foregroundStyle(sky)
            Text(trip.state == "none" ? tickets : trip.area).font(.caption2).foregroundStyle(soft).lineLimit(1)
        }
    }

    private func sprites(_ team: [Snapshot.Member], limit: Int) -> some View {
        HStack(spacing: 4) {
            ForEach(Array(team.prefix(limit).enumerated()), id: \.offset) { _, member in
                Picture(path: member.image).frame(maxWidth: 48, maxHeight: 48)
            }
        }
    }

    private func small(_ trip: Snapshot.Expedition) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            title(trip)
            Spacer(minLength: 0)
            if trip.state != "none" { sprites(trip.team, limit: 3).frame(maxHeight: 44) }
            status(trip, size: out ? .title3 : .footnote)
            if out { bar }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func medium(_ trip: Snapshot.Expedition) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .top) {
                title(trip)
                Spacer()
                status(trip, size: .title3).multilineTextAlignment(.trailing)
            }
            Spacer(minLength: 0)
            if trip.state != "none" { sprites(trip.team, limit: 6) }
            else { Text("Send a team out from Rivals.").font(.footnote).foregroundStyle(soft) }
            if out { bar }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func large(_ trip: Snapshot.Expedition) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            title(trip)
            status(trip, size: .largeTitle)
            if out { bar }
            if trip.state != "none" {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
                    ForEach(Array(trip.team.prefix(6).enumerated()), id: \.offset) { _, member in
                        VStack(spacing: 2) {
                            Picture(path: member.image).frame(height: 52)
                            Text(member.name).font(.caption2.bold()).lineLimit(1)
                            Text("Lv. \(member.level)").font(.caption2).foregroundStyle(soft)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 6)
                        .background(Color.white.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
                    }
                }
            } else {
                Text("Send a team out from Rivals.").font(.footnote).foregroundStyle(soft)
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

struct ExpeditionWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "RivalsExpedition", provider: RivalsProvider()) { ExpeditionWidgetView(entry: $0) }
            .configurationDisplayName("Idle Expedition")
            .description("Where your team is and when it will be back.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}
