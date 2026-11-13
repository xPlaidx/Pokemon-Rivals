# Apple design implementation

Applied skills: Apple Design (/Users/jaredarmstrong/.codex/skills/apple-design/SKILL.md) and SwiftUI Expert (accessibility, adaptive layout and materials references).

The existing React/Phaser frontend remains shared with Capacitor iOS. src/modern.css defines the platform presentation: content is opaque and calm, navigation floats on a single translucent layer, emerald is reserved for actions and selection. Capsule buttons provide immediate touch-down feedback. System text uses rem units and the Apple system body font when supported. Reduced motion, reduced transparency and higher contrast receive explicit fallbacks. The countdown owns its own state rather than invalidating the entire game tree each second.

Responsive arrangements use available width and height so mirrored/resized windows receive the same intentional layout as rotated phones. Both portrait and landscape remain supported. The iOS scene lifecycle was already present; no SwiftUI API migration was needed.

This is an Apple-inspired web interface, not native SwiftUI or a native Liquid Glass implementation. See BUILD-STATUS.md for the exact limits of the native visual review.

Sources: [Apple iOS 27 adaptivity and navigation](https://developer.apple.com/videos/play/wwdc2026/278/) and [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass).
