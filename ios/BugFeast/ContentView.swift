import SwiftUI

struct ContentView: View {
    @State private var game = Game()

    var body: some View {
        ZStack {
            Theme.bg.ignoresSafeArea()

            VStack(spacing: 10) {
                header
                BoardView(game: game)
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                SlotsRow(game: game)
                Text(verbatim: game.hint)
                    .font(.system(size: 14, weight: .semibold, design: .rounded))
                    .foregroundStyle(.white)
                    .frame(height: 20)
                QueueView(game: game)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .frame(maxWidth: 520)

            if game.phase != .play {
                OverlayPanel(game: game)
                    .transition(.opacity)
            }
        }
        .animation(.easeOut(duration: 0.2), value: game.phase)
    }

    private var header: some View {
        HStack {
            Button {
                game.fast.toggle()
            } label: {
                Text(verbatim: "x2")
                    .font(.system(size: 17, weight: .heavy, design: .rounded))
                    .frame(width: 48, height: 44)
                    .background(RoundedRectangle(cornerRadius: 14).fill(game.fast ? PALETTE[2] : .white))
                    .shadow(color: .black.opacity(0.18), radius: 0, x: 0, y: 4)
            }
            .accessibilityLabel("سرعة مضاعفة")

            Spacer()
            Text(verbatim: "المرحلة \(game.level)")
                .font(.system(size: 26, weight: .heavy, design: .rounded))
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.18), radius: 0, x: 0, y: 2)
            Spacer()

            Button {
                game.pause()
            } label: {
                Image(systemName: "pause.fill")
                    .font(.system(size: 18, weight: .bold))
                    .frame(width: 48, height: 44)
                    .background(RoundedRectangle(cornerRadius: 14).fill(.white))
                    .shadow(color: .black.opacity(0.18), radius: 0, x: 0, y: 4)
            }
            .accessibilityLabel("إيقاف مؤقت")
        }
        .foregroundStyle(Theme.ink)
    }
}

// MARK: - Board

struct BoardView: View {
    let game: Game

    var body: some View {
        TimelineView(.animation(minimumInterval: nil, paused: game.phase != .play)) { timeline in
            Canvas { context, size in
                draw(&context, size: size)
            }
            .onChange(of: timeline.date) { _, date in
                game.tick(date)
            }
        }
        .accessibilityLabel("لوحة اللعب")
    }

    private func draw(_ ctx: inout GraphicsContext, size: CGSize) {
        let n = game.N
        let g = game.grid
        guard n > 0, g.count == n * n else { return }

        let pad: CGFloat = 12
        let inner = max(50, min(size.width - 2 * pad, (size.height - 2 * pad) / 1.2))
        let cardW = inner + 2 * pad, cardH = inner * 1.2 + 2 * pad
        let ox = (size.width - cardW) / 2, oy = (size.height - cardH) / 2
        let card = CGRect(x: ox, y: oy, width: cardW, height: cardH)
        let bx = ox + pad, by = oy + pad

        func pt(_ x: Double, _ y: Double) -> CGPoint {
            CGPoint(x: bx + CGFloat(x) * inner, y: by + CGFloat(y) * inner)
        }

        // Card and tray.
        ctx.fill(Path(roundedRect: card.offsetBy(dx: 0, dy: 7), cornerRadius: 22), with: .color(Theme.bgDark))
        ctx.fill(Path(roundedRect: card, cornerRadius: 22), with: .color(.white))
        ctx.fill(Path(roundedRect: CGRect(x: bx - 4, y: by - 4, width: inner + 8, height: inner + 8), cornerRadius: 10),
                 with: .color(Theme.tray))

        // Pixels, batched by color.
        let cell = inner / CGFloat(n)
        let gap: CGFloat = cell > 9 ? 1 : 0.5
        var paths = [Path](repeating: Path(), count: PALETTE.count)
        var shine = Path(), shade = Path()
        for i in 0..<(n * n) {
            let v = g[i]
            if v < 0 { continue }
            let r = CGRect(x: bx + CGFloat(i % n) * cell + gap / 2,
                           y: by + CGFloat(i / n) * cell + gap / 2,
                           width: cell - gap, height: cell - gap)
            paths[v].addRect(r)
            if cell > 7 {
                let hh = max(1, cell * 0.18), lh = max(1, cell * 0.16)
                shine.addRect(CGRect(x: r.minX, y: r.minY, width: r.width, height: hh))
                shade.addRect(CGRect(x: r.minX, y: r.maxY - lh, width: r.width, height: lh))
            }
        }
        for (c, p) in paths.enumerated() where !p.isEmpty {
            ctx.fill(p, with: .color(PALETTE[c]))
        }
        ctx.fill(shine, with: .color(.white.opacity(0.28)))
        ctx.fill(shade, with: .color(.black.opacity(0.14)))

        // Hole.
        let hp = pt(Game.holeX, Game.holeY)
        let rx = max(24, inner * 0.09), ry = max(9, inner * 0.034)
        ctx.fill(Path(ellipseIn: CGRect(x: hp.x - rx - 4, y: hp.y - ry + 1, width: (rx + 4) * 2, height: (ry + 2) * 2)),
                 with: .color(Color(hex: 0x6b4430)))
        ctx.fill(Path(ellipseIn: CGRect(x: hp.x - rx, y: hp.y - ry, width: rx * 2, height: ry * 2)),
                 with: .color(Color(hex: 0x2a1810)))

        // Crumbs.
        for k in game.crumbs {
            let p = pt(k.x, k.y)
            ctx.fill(Path(CGRect(x: p.x - 2, y: p.y - 2, width: 4, height: 4)),
                     with: .color(PALETTE[k.color].opacity(max(0, min(1, k.life * 2)))))
        }

        // Bugs.
        let s = max(5, min(9, cell * 0.55))
        for b in game.bugs {
            drawBug(ctx, at: pt(b.x, b.y), angle: CGFloat(b.angle), size: s,
                    color: PALETTE[b.color], wiggle: CGFloat(b.wiggle))
        }
    }

    private func drawBug(_ base: GraphicsContext, at p: CGPoint, angle: CGFloat, size s: CGFloat,
                         color: Color, wiggle: CGFloat) {
        var c = base
        c.translateBy(x: p.x, y: p.y)
        c.rotate(by: .radians(Double(angle) + .pi / 2))
        let ink = Theme.bugInk
        let lw = max(1, s * 0.18)
        let l = sin(wiggle) * s * 0.25

        var legs = Path()
        for k: CGFloat in [-1, 0, 1] {
            let sign: CGFloat = k == 0 ? -1 : 1
            legs.move(to: CGPoint(x: -s * 0.5, y: k * s * 0.4))
            legs.addLine(to: CGPoint(x: -s * 1.05, y: k * s * 0.4 + l * sign))
            legs.move(to: CGPoint(x: s * 0.5, y: k * s * 0.4))
            legs.addLine(to: CGPoint(x: s * 1.05, y: k * s * 0.4 - l * sign))
        }
        c.stroke(legs, with: .color(ink), lineWidth: lw)

        c.fill(Path(ellipseIn: CGRect(x: -s * 0.42, y: -s * 1.27, width: s * 0.84, height: s * 0.84)),
               with: .color(ink))

        let body = Path(ellipseIn: CGRect(x: -s * 0.62, y: -s * 0.7, width: s * 1.24, height: s * 1.6))
        c.fill(body, with: .color(color))
        c.stroke(body, with: .color(ink), lineWidth: lw)

        var line = Path()
        line.move(to: CGPoint(x: 0, y: -s * 0.7))
        line.addLine(to: CGPoint(x: 0, y: s * 0.9))
        c.stroke(line, with: .color(ink), lineWidth: lw)

        c.fill(Path(ellipseIn: CGRect(x: -s * 0.39, y: -s * 0.24, width: s * 0.28, height: s * 0.28)),
               with: .color(.white.opacity(0.7)))
    }
}

// MARK: - Boxes

struct BoxFace: View {
    let color: Int
    let number: Int
    var height: CGFloat = 54
    var fontSize: CGFloat = 24
    var icon = false

    var body: some View {
        let light = LIGHT_COLORS.contains(color)
        ZStack(alignment: .bottom) {
            RoundedRectangle(cornerRadius: 14).fill(PALETTE[color])
            RoundedRectangle(cornerRadius: 14)
                .fill(Color.black.opacity(0.22))
                .mask(VStack(spacing: 0) { Spacer(minLength: 0); Rectangle().frame(height: 6) })
            HStack(spacing: 4) {
                Text(verbatim: String(number))
                    .font(.system(size: fontSize, weight: .heavy, design: .rounded))
                    .monospacedDigit()
                if icon {
                    Image(systemName: "ladybug.fill")
                        .font(.system(size: fontSize * 0.7))
                        .opacity(0.8)
                }
            }
            .foregroundStyle(light ? Theme.ink : .white)
            .shadow(color: .black.opacity(light ? 0 : 0.35), radius: 0, x: 0, y: 2)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .frame(height: height)
        .shadow(color: .black.opacity(0.2), radius: 0, x: 0, y: 3)
    }
}

struct SlotsRow: View {
    let game: Game

    var body: some View {
        HStack(spacing: 8) {
            ForEach(game.slots.indices, id: \.self) { i in
                ZStack(alignment: .bottom) {
                    if let s = game.slots[i] {
                        BoxFace(color: s.color, number: s.left, height: 56)
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Rectangle().fill(.black.opacity(0.25))
                                Rectangle().fill(.white)
                                    .frame(width: geo.size.width * CGFloat(s.left) / CGFloat(max(1, s.total)))
                            }
                        }
                        .frame(height: 5)
                        .clipShape(RoundedRectangle(cornerRadius: 3))
                        .padding(.horizontal, 6)
                        .padding(.bottom, 3)
                    } else {
                        RoundedRectangle(cornerRadius: 14)
                            .fill(.white.opacity(0.35))
                            .overlay(
                                RoundedRectangle(cornerRadius: 14)
                                    .strokeBorder(.white.opacity(0.75), style: StrokeStyle(lineWidth: 2, dash: [6, 4]))
                            )
                            .frame(height: 56)
                    }
                }
                .frame(maxWidth: .infinity)
            }
        }
        .frame(height: 60)
    }
}

struct QueueView: View {
    let game: Game

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            ForEach(0..<game.columns.count, id: \.self) { col in
                VStack(spacing: 6) {
                    let boxes = Array(game.columns[col].prefix(3))
                    if boxes.isEmpty {
                        RoundedRectangle(cornerRadius: 14)
                            .fill(.black.opacity(0.08))
                            .frame(height: 54)
                    }
                    ForEach(Array(boxes.enumerated()), id: \.element.id) { k, box in
                        if k == 0 {
                            Button {
                                game.launch(col)
                            } label: {
                                BoxFace(color: box.color, number: box.count, icon: true)
                            }
                            .buttonStyle(PressStyle())
                            .accessibilityLabel("صندوق \(box.count) خنفساء")
                        } else {
                            BoxFace(color: box.color, number: box.count,
                                    height: k == 1 ? 36 : 26, fontSize: k == 1 ? 17 : 14)
                                .saturation(0.7)
                                .opacity(k == 1 ? 0.55 : 0.35)
                                .accessibilityHidden(true)
                        }
                    }
                }
                .frame(maxWidth: .infinity, alignment: .top)
            }
        }
        .frame(height: 134, alignment: .top)
    }
}

struct PressStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .offset(y: configuration.isPressed ? 3 : 0)
            .animation(.easeOut(duration: 0.08), value: configuration.isPressed)
    }
}

// MARK: - Overlay

struct OverlayPanel: View {
    let game: Game

    var body: some View {
        ZStack {
            Color(hex: 0x0a1e22).opacity(0.55).ignoresSafeArea()
            VStack(spacing: 10) {
                Image(systemName: iconName)
                    .font(.system(size: 64))
                    .foregroundStyle(iconColor)
                    .padding(.bottom, 4)
                Text(verbatim: title)
                    .font(.system(size: 34, weight: .heavy, design: .rounded))
                Text(verbatim: message)
                    .font(.system(size: 17, design: .rounded))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.bottom, 8)
                buttons
            }
            .foregroundStyle(Theme.ink)
            .padding(24)
            .frame(maxWidth: 360)
            .background(
                RoundedRectangle(cornerRadius: 26)
                    .fill(.white)
                    .shadow(color: .black.opacity(0.2), radius: 0, x: 0, y: 10)
            )
            .padding(20)
        }
    }

    private var iconName: String {
        switch game.phase {
        case .won: "checkmark.seal.fill"
        case .lost: "exclamationmark.triangle.fill"
        case .paused: "pause.circle.fill"
        default: "ladybug.fill"
        }
    }

    private var iconColor: Color {
        switch game.phase {
        case .won: PALETTE[3]
        case .lost: Theme.accent
        case .paused: PALETTE[4]
        default: PALETTE[0]
        }
    }

    private var title: String {
        switch game.phase {
        case .won: "أحسنت!"
        case .lost: "علقت الخنافس!"
        case .paused: "إيقاف مؤقت"
        default: "وليمة الخنافس"
        }
    }

    private var message: String {
        switch game.phase {
        case .won: "الخنافس أكلت الصورة كاملة في المرحلة \(game.level)"
        case .lost: "كل الخانات ممتلئة ولا يوجد لون مكشوف تأكله."
        case .paused: "المرحلة \(game.level)"
        default: "أطلق صناديق الخنافس الملونة. كل خنفساء تأكل بكسلات لونها المكشوفة من الأطراف. لديك 5 خانات فقط، فاختر الترتيب بذكاء!"
        }
    }

    @ViewBuilder private var buttons: some View {
        switch game.phase {
        case .won:
            BigButton(title: "المرحلة التالية") { game.nextLevel() }
        case .lost:
            if !game.usedExtra {
                BigButton(title: "أضف خانة إضافية") { game.addSlot() }
            }
            BigButton(title: "أعد المرحلة", primary: false) { game.restart() }
        case .paused:
            BigButton(title: "متابعة") { game.resume() }
            BigButton(title: "إعادة المرحلة", primary: false) { game.restart() }
            BigButton(title: "من البداية (المرحلة 1)", primary: false) { game.startOver() }
        default:
            BigButton(title: "العب") { game.start() }
        }
    }
}

struct BigButton: View {
    let title: String
    var primary = true
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(verbatim: title)
                .font(.system(size: 21, weight: .heavy, design: .rounded))
                .foregroundStyle(primary ? .white : Theme.ink)
                .frame(maxWidth: .infinity, minHeight: 54)
                .background(
                    RoundedRectangle(cornerRadius: 16)
                        .fill(primary ? Theme.accent : Theme.soft)
                        .shadow(color: primary ? Theme.accentDark : .black.opacity(0.15), radius: 0, x: 0, y: 5)
                )
        }
        .buttonStyle(PressStyle())
        .padding(.top, 4)
    }
}

#Preview {
    ContentView()
}
