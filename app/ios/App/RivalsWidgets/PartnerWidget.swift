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

    private func small(_ partner: Snapshot.Partner) -> some View {
        VStack(spacing: 4) {
            Picture(path: partner.image).frame(maxHeight: .infinity)
            name(partner, font: .subheadline)
            Text("Lv. \(partner.level)").font(.caption2).foregroundStyle(soft)
        }
    }

    private func medium(_ partner: Snapshot.Partner) -> some View {
        HStack(spacing: 16) {
            Picture(path: partner.image).frame(maxWidth: 110, maxHeight: .infinity)
            VStack(alignment: .leading, spacing: 6) {
                Text("Partner").font(.caption.bold()).foregroundStyle(sky)
                name(partner, font: .title3)
                Text(partner.name == partner.species ? "Lv. \(partner.level)" : "\(partner.species) · Lv. \(partner.level)")
                    .font(.footnote).foregroundStyle(soft)
                experience(partner)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func large(_ partner: Snapshot.Partner) -> some View {
        VStack(spacing: 10) {
            Text("Partner").font(.caption.bold()).foregroundStyle(sky).frame(maxWidth: .infinity, alignment: .leading)
            Picture(path: partner.image).frame(maxHeight: .infinity)
            name(partner, font: .title2)
            Text(partner.name == partner.species ? "Lv. \(partner.level)" : "\(partner.species) · Lv. \(partner.level)")
                .font(.subheadline).foregroundStyle(soft)
            experience(partner)
            if !partner.team.isEmpty {
                HStack(spacing: 6) {
                    ForEach(Array(partner.team.enumerated()), id: \.offset) { _, member in
                        VStack(spacing: 2) {
                            Picture(path: member.image).frame(height: 40)
                            Text("Lv. \(member.level)").font(.caption2).foregroundStyle(soft)
                        }
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 5)
                        .background(Color.white.opacity(0.07), in: RoundedRectangle(cornerRadius: 12))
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
