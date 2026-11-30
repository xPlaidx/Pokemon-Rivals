// Egg incubators: how long until each egg hatches. What is inside stays a surprise.
import SwiftUI
import WidgetKit

private struct Slot: Identifiable {
    let id: Int
    let egg: Snapshot.Incubator
    let now: Date
    var ready: Bool { !egg.empty && day(egg.readyAt) <= now }
    var title: String { egg.shiny ? "Shiny Incubator" : "Incubator \(id + 1)" }
    var range: ClosedRange<Date> { day(egg.startedAt)...max(day(egg.readyAt), day(egg.startedAt).addingTimeInterval(1)) }
}

private struct TimeLeft: View {
    let slot: Slot
    var body: some View {
        if slot.egg.empty { Text("Empty").foregroundStyle(soft) }
        else if slot.ready { Text("Ready!").bold().foregroundStyle(gold) }
        else { Text(day(slot.egg.readyAt), style: .relative).monospacedDigit() }
    }
}

private struct EggPicture: View {
    let slot: Slot
    var body: some View {
        if slot.egg.empty {
            Ellipse().stroke(soft.opacity(0.5), style: StrokeStyle(lineWidth: 2, dash: [4, 3])).aspectRatio(0.78, contentMode: .fit)
        } else {
            Platform(glow: slot.ready ? gold : (slot.egg.shiny ? gold : sky)) { Picture(path: slot.egg.image).padding(.bottom, 5) }
        }
    }
}

struct EggWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: RivalsEntry

    private var slots: [Slot] {
        (entry.snapshot?.eggs?.incubators ?? []).enumerated().map { Slot(id: $0.offset, egg: $0.element, now: entry.date) }
    }
    private var waiting: Int { entry.snapshot?.eggs?.waiting ?? 0 }
    // The egg that is ready, else the one that will be soonest.
    private var next: Slot? { slots.filter { !$0.egg.empty }.min { ($0.egg.readyAt ?? 0) < ($1.egg.readyAt ?? 0) } }
    private var readyCount: Int { slots.filter { $0.ready }.count }

    var body: some View {
        content.foregroundStyle(ink).rivalsBackground("eggs")
    }

    @ViewBuilder private var content: some View {
        if entry.snapshot == nil {
            OpenAppNote()
        } else {
            switch family {
            case .accessoryInline: inline
            case .accessoryCircular: circular
            case .accessoryRectangular: rectangular
            case .systemSmall: small
            case .systemMedium: medium
            default: large
            }
        }
    }

    @ViewBuilder private var inline: some View {
        if let next { if next.ready { Text("An egg is ready!") } else { Text("Egg in \(Text(day(next.egg.readyAt), style: .relative))") } }
        else { Text("No eggs incubating") }
    }

    @ViewBuilder private var circular: some View {
        if let next, !next.ready {
            ProgressView(timerInterval: next.range, countsDown: false) { Text("Egg") } currentValueLabel: { Image(systemName: "oval.portrait.fill") }
                .progressViewStyle(.circular)
        } else {
            ZStack {
                AccessoryWidgetBackground()
                Image(systemName: next == nil ? "oval.portrait" : "sparkles").font(.title2)
            }
        }
    }

    @ViewBuilder private var rectangular: some View {
        if let next {
            VStack(alignment: .leading, spacing: 2) {
                Text(readyCount > 1 ? "\(readyCount) eggs" : "Next egg").font(.headline)
                TimeLeft(slot: next)
                if !next.ready { ProgressView(timerInterval: next.range, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() } }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        } else {
            Text(waiting > 0 ? "\(waiting) eggs waiting for an incubator" : "No eggs incubating")
        }
    }

    private var small: some View {
        VStack(spacing: 6) {
            HStack { Tag(symbol: "oval.portrait.fill", text: "Eggs"); Spacer(minLength: 0) }
            if let next {
                EggPicture(slot: next).frame(maxHeight: .infinity)
                TimeLeft(slot: next).font(.footnote).multilineTextAlignment(.center).frame(maxWidth: .infinity)
                if slots.count > 1 {
                    Text("\(slots.filter { !$0.egg.empty }.count) of \(slots.count) in use").font(.caption2).foregroundStyle(soft)
                }
            } else {
                Spacer()
                Text(waiting > 0 ? "\(waiting) waiting" : "No eggs").font(.footnote).foregroundStyle(soft)
                Spacer()
            }
        }
    }

    private var medium: some View {
        VStack(spacing: 6) {
            header
            HStack(spacing: 8) {
                ForEach(slots) { slot in
                    VStack(spacing: 5) {
                        EggPicture(slot: slot).frame(maxHeight: .infinity)
                        TimeLeft(slot: slot).font(.caption2).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.8)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.horizontal, 4).padding(.vertical, 6)
                    .rivalsPanel(radius: 12, highlight: slot.ready)
                }
            }
        }
    }

    private var large: some View {
        VStack(spacing: 10) {
            header
            ForEach(slots) { slot in
                HStack(spacing: 12) {
                    EggPicture(slot: slot).frame(width: 52, height: 64)
                    VStack(alignment: .leading, spacing: 4) {
                        Text(slot.title).font(.subheadline.bold())
                        TimeLeft(slot: slot).font(.footnote)
                        if !slot.egg.empty && !slot.ready {
                            ProgressView(timerInterval: slot.range, countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }.tint(sky)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(10)
                .rivalsPanel(highlight: slot.ready)
            }
            Spacer(minLength: 0)
        }
    }

    private var header: some View {
        HStack {
            Tag(symbol: "oval.portrait.fill", text: "Incubators")
            Spacer()
            if waiting > 0 { Text("\(waiting) waiting").font(.caption2).foregroundStyle(soft) }
        }
    }
}

struct EggWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "RivalsEggs", provider: RivalsProvider()) { EggWidgetView(entry: $0) }
            .configurationDisplayName("Egg Incubators")
            .description("Time left until your eggs hatch.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}
