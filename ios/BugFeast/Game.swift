import SwiftUI
import UIKit

// MARK: - Colors

extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 255) / 255,
                  green: Double((hex >> 8) & 255) / 255,
                  blue: Double(hex & 255) / 255)
    }
}

let PALETTE: [Color] = [
    0xff4d5e, 0xff9f1c, 0xffd23f, 0x3ddc84, 0x2ec4f0, 0x4361ee,
    0x9b5de5, 0xf15bb5, 0x8d5a3b, 0xffffff, 0x2b2d42, 0x00b894
].map { Color(hex: $0) }

/// Colors that need dark text on top of them (yellow, white).
let LIGHT_COLORS: Set<Int> = [2, 9]

enum Theme {
    static let bg = Color(hex: 0x2ec4b6)
    static let bgDark = Color(hex: 0x25a99d)
    static let ink = Color(hex: 0x13213a)
    static let accent = Color(hex: 0xff5d73)
    static let accentDark = Color(hex: 0xc73a52)
    static let soft = Color(hex: 0xe7f7f5)
    static let tray = Color(hex: 0xf1fbfa)
    static let bugInk = Color(hex: 0x2b2d42)
}

// MARK: - Random numbers (seeded, so each level always looks the same)

struct SeededRNG {
    var seed: Int64

    mutating func next() -> Double {
        seed = (seed * 16807) % 2147483647
        return Double(seed - 1) / 2147483646
    }

    mutating func int(_ a: Int, _ b: Int) -> Int {
        min(b, a + Int(next() * Double(b - a + 1)))
    }

    mutating func pick<T>(_ arr: [T]) -> T {
        arr[min(arr.count - 1, Int(next() * Double(arr.count)))]
    }

    mutating func shuffle<T>(_ a: inout [T]) {
        guard a.count > 1 else { return }
        for i in stride(from: a.count - 1, to: 0, by: -1) {
            let j = min(i, Int(next() * Double(i + 1)))
            a.swapAt(i, j)
        }
    }

    mutating func colors(_ k: Int) -> [Int] {
        var a = [0, 1, 2, 3, 4, 5, 6, 7, 8, 11]
        shuffle(&a)
        return Array(a.prefix(k))
    }
}

// MARK: - Pictures

enum Pictures {
    static let count = 9

    /// Returns a function that gives the color index of pixel (x, y).
    static func make(kind: Int, N: Int, rng: inout SeededRNG) -> (Int, Int) -> Int {
        let n = Double(N)
        let h = (n - 1) / 2
        switch kind {
        case 0: // quilt of blocks
            let k = rng.int(4, 6)
            let c = rng.colors(k)
            let b = rng.int(3, 5)
            let w = (N + b - 1) / b
            var m: [Int] = []
            for _ in 0..<(w * w) { m.append(rng.pick(c)) }
            return { x, y in m[(y / b) * w + x / b] }
        case 1: // square rings
            let k = rng.int(3, 5)
            let c = rng.colors(k)
            let w = Double(rng.int(2, 3))
            return { x, y in
                let d = max(abs(Double(x) - h), abs(Double(y) - h))
                return c[Int(floor(d / w)) % c.count]
            }
        case 2: // diagonal stripes
            let k = rng.int(3, 5)
            let c = rng.colors(k)
            let w = rng.int(2, 4)
            return { x, y in c[((x + y) / w) % c.count] }
        case 3: // heart
            let c = rng.colors(3)
            return { x, y in
                let X = (Double(x) - h) / (n * 0.36)
                let Y = -(Double(y) - n * 0.46) / (n * 0.36)
                let a = X * X + Y * Y - 1
                let v = a * a * a - X * X * Y * Y * Y
                if v <= 0 { return c[1] }
                if v < 0.08 && Y > -1.1 { return c[2] }
                return c[0]
            }
        case 4: // sun
            return { x, y in
                let dx = Double(x) - h, dy = Double(y) - h
                let d = hypot(dx, dy), a = atan2(dy, dx)
                if d < n * 0.24 { return 2 }
                if d < n * 0.46 && cos(a * 8) > 0.55 { return 1 }
                return Double(y) > n * 0.82 ? 3 : 4
            }
        case 5: // mushroom
            return { x, y in
                let dx = Double(x) - h, yy = Double(y), cy = n * 0.52
                if yy < cy && hypot(dx / (n * 0.44), (yy - cy) / (n * 0.42)) < 1 {
                    let spot = hypot(dx.truncatingRemainder(dividingBy: 5),
                                     yy.truncatingRemainder(dividingBy: 5) - 2) < 1.3
                    return (spot && yy > n * 0.18) ? 9 : 0
                }
                if yy >= cy && yy < n * 0.88 && abs(dx) < n * 0.15 { return 9 }
                return yy >= n * 0.88 ? 3 : 4
            }
        case 6: // waves
            let k = rng.int(3, 5)
            let c = rng.colors(k)
            return { x, y in
                let cnt = Double(c.count)
                let v = (Double(y) + sin(Double(x) / n * 2 * Double.pi) * n * 0.12 + n) / (n / cnt)
                return c[Int(floor(v)) % c.count]
            }
        case 7: // diamond
            let k = rng.int(3, 4)
            let c = rng.colors(k)
            let w = Double(rng.int(2, 3))
            return { x, y in
                let d = abs(Double(x) - h) + abs(Double(y) - h)
                return c[Int(floor(d / w)) % c.count]
            }
        default: // fish
            return { x, y in
                let xd = Double(x), yd = Double(y)
                let X = (xd - n * 0.42) / (n * 0.32), Y = (yd - h) / (n * 0.22)
                if X * X + Y * Y < 1 {
                    if hypot(xd - n * 0.6, yd - h * 0.85) < n * 0.05 { return 10 }
                    return (x / 3) % 2 == 1 ? 1 : 2
                }
                if xd < n * 0.2 && xd > n * 0.04 && abs(yd - h) < (n * 0.2 - xd) * 1.1 { return 1 }
                return yd > n * 0.85 ? 11 : 4
            }
        }
    }
}

// MARK: - Game model

struct Box: Identifiable {
    let id = UUID()
    let color: Int
    let count: Int
}

struct Slot {
    let color: Int
    let total: Int
    var left: Int
    var flying = 0
}

struct Bug {
    var x: Double, y: Double
    let tx: Double, ty: Double
    let target: Int
    let slot: Int
    let color: Int
    let speed: Double
    var returning = false
    var angle = 0.0
    var wiggle: Double
}

struct Crumb {
    var x: Double, y: Double, vx: Double, vy: Double, life: Double
    let color: Int
}

@MainActor
@Observable
final class Game {
    enum Phase { case intro, play, won, lost, paused }

    /// Hole position in board units (board is 0...1 on both axes).
    static let holeX = 0.5
    static let holeY = 1.1
    static let columnCount = 4
    static let baseSlots = 5

    var level = 1
    var N = 14
    var grid: [Int] = []
    var columns: [[Box]] = []
    var slots: [Slot?] = []
    var bugs: [Bug] = []
    var crumbs: [Crumb] = []
    var remaining = 0
    var phase: Phase = .intro
    var usedExtra = false
    var fast = false
    var hint = "اضغط على صندوق لإطلاق الخنافس"

    @ObservationIgnored private var reserved: [Bool] = []
    @ObservationIgnored private var cooldown: [Double] = []
    @ObservationIgnored private var stuck = 0.0
    @ObservationIgnored private var lastTick: Date?
    @ObservationIgnored private var rng = SeededRNG(seed: 1)
    private let tap = UIImpactFeedbackGenerator(style: .light)
    private let notify = UINotificationFeedbackGenerator()

    init() {
        let saved = UserDefaults.standard.integer(forKey: "level")
        build(max(1, saved))
        phase = level == 1 ? .intro : .play
    }

    // MARK: Level setup

    func build(_ lv: Int) {
        level = lv
        rng = SeededRNG(seed: Int64(lv) * 7919 + 13)
        let n = min(14 + Int(Double(lv) * 1.2), 30)
        let paint = Pictures.make(kind: (lv - 1) % Pictures.count, N: n, rng: &rng)
        var g = [Int](repeating: 0, count: n * n)
        for y in 0..<n { for x in 0..<n { g[y * n + x] = paint(x, y) } }

        // Distance of each pixel from the picture edge, so boxes come outer-first.
        var dep = [Int](repeating: -1, count: n * n)
        var q: [Int] = []
        for i in 0..<(n * n) {
            let x = i % n, y = i / n
            if x == 0 || y == 0 || x == n - 1 || y == n - 1 { dep[i] = 0; q.append(i) }
        }
        var k = 0
        while k < q.count {
            let i = q[k]; k += 1
            let x = i % n, y = i / n
            for (dx, dy) in [(1, 0), (-1, 0), (0, 1), (0, -1)] {
                let X = x + dx, Y = y + dy
                if X < 0 || Y < 0 || X >= n || Y >= n { continue }
                let j = Y * n + X
                if dep[j] < 0 { dep[j] = dep[i] + 1; q.append(j) }
            }
        }

        var byColor: [Int: [Int]] = [:]
        for i in 0..<(n * n) { byColor[g[i], default: []].append(i) }

        var chunks: [(c: Int, n: Int, d: Double)] = []
        let lo = max(6, Int((Double(n) * 0.7).rounded()))
        let hi = Int((Double(n) * 2.4).rounded())
        for c in byColor.keys.sorted() {
            let cells = byColor[c]!.sorted { dep[$0] < dep[$1] }
            var s = 0
            while s < cells.count {
                var cnt = rng.int(lo, hi)
                if cells.count - s - cnt < lo { cnt = cells.count - s }
                let part = cells[s..<(s + cnt)]
                let avg = Double(part.reduce(0) { $0 + dep[$1] }) / Double(cnt)
                let noise = rng.next() * Double(n) * 0.12
                chunks.append((c: c, n: cnt, d: avg + noise))
                s += cnt
            }
        }
        chunks.sort { $0.d < $1.d }
        var cols = [[Box]](repeating: [], count: Self.columnCount)
        for (i, ch) in chunks.enumerated() {
            cols[i % Self.columnCount].append(Box(color: ch.c, count: ch.n))
        }

        N = n
        grid = g
        columns = cols
        reserved = [Bool](repeating: false, count: n * n)
        slots = [Slot?](repeating: nil, count: Self.baseSlots)
        cooldown = [Double](repeating: 0, count: Self.baseSlots)
        bugs = []
        crumbs = []
        remaining = n * n
        usedExtra = false
        stuck = 0
        lastTick = nil
        hint = "اضغط على صندوق لإطلاق الخنافس"
        phase = .play
    }

    // MARK: Player actions

    func launch(_ col: Int) {
        guard phase == .play, col < columns.count, !columns[col].isEmpty else { return }
        guard let free = slots.firstIndex(where: { $0 == nil }) else {
            hint = "الخانات ممتلئة! انتظر حتى تنتهي الخنافس"
            notify.notificationOccurred(.warning)
            return
        }
        let b = columns[col].removeFirst()
        slots[free] = Slot(color: b.color, total: b.count, left: b.count)
        cooldown[free] = 0
        stuck = 0
        hint = ""
        tap.impactOccurred()
    }

    func start() { phase = .play }
    func pause() { if phase == .play { phase = .paused } }
    func resume() { if phase == .paused { lastTick = nil; phase = .play } }
    func restart() { build(level) }
    func nextLevel() { build(level + 1) }

    func startOver() {
        UserDefaults.standard.set(1, forKey: "level")
        build(1)
    }

    func addSlot() {
        guard !usedExtra else { return }
        usedExtra = true
        slots.append(nil)
        cooldown.append(0)
        stuck = 0
        lastTick = nil
        phase = .play
    }

    // MARK: Simulation

    func tick(_ now: Date) {
        defer { lastTick = now }
        guard let last = lastTick, phase == .play else { return }
        let dt = min(0.05, now.timeIntervalSince(last))
        if fast {
            step(dt)
            step(dt)
        } else {
            step(dt)
        }
    }

    private func center(_ i: Int) -> (Double, Double) {
        ((Double(i % N) + 0.5) / Double(N), (Double(i / N) + 0.5) / Double(N))
    }

    private func exposed(_ i: Int, _ g: [Int], _ n: Int) -> Bool {
        let x = i % n, y = i / n
        if x == 0 || y == 0 || x == n - 1 || y == n - 1 { return true }
        return g[i - 1] < 0 || g[i + 1] < 0 || g[i - n] < 0 || g[i + n] < 0
    }

    private func target(_ c: Int) -> Int? {
        let g = grid, n = N, res = reserved
        var best: Int?
        var bd = Double.infinity
        for i in 0..<(n * n) where g[i] == c && !res[i] && exposed(i, g, n) {
            let x = (Double(i % n) + 0.5) / Double(n), y = (Double(i / n) + 0.5) / Double(n)
            let d = hypot(x - Self.holeX, y - Self.holeY) + rng.next() * 3 / Double(n)
            if d < bd { bd = d; best = i }
        }
        return best
    }

    private func canEat(_ c: Int) -> Bool {
        let g = grid, n = N, res = reserved
        for i in 0..<(n * n) where g[i] == c && !res[i] && exposed(i, g, n) { return true }
        return false
    }

    private func step(_ dt: Double) {
        guard phase == .play else { return }

        // Each active slot sends out bugs.
        for si in slots.indices {
            guard var s = slots[si] else { continue }
            cooldown[si] -= dt
            guard cooldown[si] <= 0, s.left - s.flying > 0 else { continue }
            if let t = target(s.color) {
                reserved[t] = true
                s.flying += 1
                slots[si] = s
                let (tx, ty) = center(t)
                let startX = Self.holeX + (rng.next() - 0.5) * 0.05
                let speed = 1.2 + rng.next() * 0.3
                let wiggle = rng.next() * 6
                bugs.append(Bug(x: startX, y: Self.holeY, tx: tx, ty: ty, target: t,
                                slot: si, color: s.color, speed: speed, wiggle: wiggle))
                cooldown[si] = 0.07
            } else {
                cooldown[si] = 0.15
            }
        }

        // Move bugs.
        var i = 0
        while i < bugs.count {
            var b = bugs[i]
            let destX = b.returning ? Self.holeX : b.tx
            let destY = b.returning ? Self.holeY : b.ty
            let dx = destX - b.x, dy = destY - b.y
            let d = hypot(dx, dy)
            let mv = b.speed * dt
            b.angle = atan2(dy, dx)
            b.wiggle += dt * 30
            if d <= mv {
                b.x = destX; b.y = destY
                if b.returning {
                    bugs.remove(at: i)
                    continue
                }
                b.returning = true
                eat(b)
            } else {
                b.x += dx / d * mv
                b.y += dy / d * mv
            }
            bugs[i] = b
            i += 1
        }

        // Crumbs.
        for j in crumbs.indices {
            crumbs[j].x += crumbs[j].vx * dt
            crumbs[j].y += crumbs[j].vy * dt
            crumbs[j].vy += 0.8 * dt
            crumbs[j].life -= dt
        }
        crumbs.removeAll { $0.life <= 0 }

        // Win / lose.
        if remaining <= 0 && bugs.isEmpty { win(); return }
        let full = slots.allSatisfy { $0 != nil }
        if full && bugs.isEmpty && !slots.contains(where: { canEat($0!.color) }) {
            stuck += dt
            if stuck > 0.6 { lose() }
        } else {
            stuck = 0
        }
    }

    private func eat(_ b: Bug) {
        grid[b.target] = -1
        reserved[b.target] = false
        remaining -= 1
        if var s = slots[b.slot] {
            s.left -= 1
            s.flying -= 1
            slots[b.slot] = s.left <= 0 ? nil : s
        }
        for _ in 0..<3 {
            let vx = (rng.next() - 0.5) * 0.25
            let vy = -rng.next() * 0.25
            crumbs.append(Crumb(x: b.tx, y: b.ty, vx: vx, vy: vy, life: 0.5, color: b.color))
        }
        if rng.next() < 0.12 { tap.impactOccurred(intensity: 0.4) }
    }

    private func win() {
        phase = .won
        UserDefaults.standard.set(level + 1, forKey: "level")
        notify.notificationOccurred(.success)
    }

    private func lose() {
        phase = .lost
        notify.notificationOccurred(.error)
    }
}
