// Partner Pokémon: the one at the front of your party.
import SwiftUI
import WidgetKit

struct PartnerWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: RivalsEntry

    var body: some View {
        content.foregroundStyle(ink).rivalsBackground("home")
    }

    @ViewBuilder private var content: some View {
        if let partner = entry.snapshot?.partner {
            switch family {
            case .accessoryInline: Text("\(partner.name) · Lv. \(partner.level)")
            case .accessoryCircular:
                Gauge(value: partner.progress) { Text("EXP") } currentValueLabel: { Picture(path: partner.image).padding(2) }
                    .gaugeStyle(.accessoryCircularCapacity)
            case .accessoryRectangular:
                HStack(spacing: 8) {
                    Picture(path: partner.image).frame(width: 40)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(partner.name).font(.headline).lineLimit(1)
                        Text("Lv. \(partner.level)")
                        ProgressView(value: partner.progress)
                    }
                }
            case .systemSmall: small(partner)
            case .systemMedium: medium(partner)
            default: large(partner)
            }
        } else {
            OpenAppNote()
        }
    }

    private func name(_ partner: Snapshot.Partner, font: Font) -> some View {
        HStack(spacing: 4) {
            Text(partner.name).font(font).bold().lineLimit(1).minimumScaleFactor(0.7)
            if partner.shiny { Image(systemName: "sparkles").font(.caption).foregroundStyle(gold).accessibilityLabel("Shiny") }
        }
    }

    private func experience(_ partner: Snapshot.Partner) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            ProgressView(value: partner.progress).tint(sky)
            Text(partner.level >= 100 ? "Max level" : "\(Int((partner.progress * 100).rounded()))% to Lv. \(partner.level + 1)")
                .font(.caption2).foregroundStyle(soft)
        }
    }

    private func stage(_ partner: Snapshot.Partner) -> some View {
        Platform(glow: partner.shiny ? gold : sky) { Picture(path: partner.image).padding(.bottom, 6) }
    }

    private func small(_ partner: Snapshot.Partner) -> some View {
        VStack(spacing: 4) {
            HStack { Tag(symbol: "star.fill", text: "Partner"); Spacer(minLength: 0) }
            stage(partner).frame(maxHeight: .infinity)
            HStack(spacing: 4) {
                name(partner, font: .footnote)
                Spacer(minLength: 0)
                LevelBadge(level: partner.level)
            }
            ProgressView(value: partner.progress).tint(sky)
        }
    }

    private func medium(_ partner: Snapshot.Partner) -> some View {
        HStack(spacing: 14) {
            stage(partner).frame(maxWidth: 110, maxHeight: .infinity)
            VStack(alignment: .leading, spacing: 8) {
                Tag(symbol: "star.fill", text: "Partner")
                VStack(alignment: .leading, spacing: 5) {
                    HStack(spacing: 6) {
                        name(partner, font: .title3)
                        Spacer(minLength: 0)
                        LevelBadge(level: partner.level)
                    }
                    if partner.name != partner.species { Text(partner.species).font(.caption).foregroundStyle(soft) }
                    experience(partner)
                }
                .padding(10)
                .rivalsPanel(highlight: partner.shiny)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func large(_ partner: Snapshot.Partner) -> some View {
        VStack(spacing: 10) {
            HStack { Tag(symbol: "star.fill", text: "Partner"); Spacer(minLength: 0) }
            stage(partner).frame(maxHeight: .infinity)
            VStack(alignment: .leading, spacing: 5) {
                HStack(spacing: 6) {
                    name(partner, font: .title2)
                    Spacer(minLength: 0)
                    LevelBadge(level: partner.level)
                }
                if partner.name != partner.species { Text(partner.species).font(.subheadline).foregroundStyle(soft) }
                experience(partner)
            }
            .padding(12)
            .rivalsPanel(highlight: partner.shiny)
            if !partner.team.isEmpty {
                HStack(spacing: 6) {
                    ForEach(Array(partner.team.enumerated()), id: \.offset) { _, member in
                        VStack(spacing: 2) {
                            Picture(path: member.image).frame(height: 40)
                            Text("Lv\(member.level)").font(.system(.caption2, design: .rounded).weight(.bold)).foregroundStyle(soft)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 5)
                        .rivalsPanel(radius: 12)
                    }
                }
            }
        }
    }
}

struct PartnerWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "RivalsPartner", provider: RivalsProvider()) { PartnerWidgetView(entry: $0) }
            .configurationDisplayName("Partner Pokémon")
            .description("The Pokémon at the front of your party.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
    }
}

@main
struct RivalsWidgetBundle: WidgetBundle {
    var body: some Widget {
        EggWidget()
        ExpeditionWidget()
        PartnerWidget()
    }
}
