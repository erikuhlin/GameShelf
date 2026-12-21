//
//  GameProgressSectionView.swift
//  gameshelf
//

import SwiftUI
import UIKit

struct GameProgressSectionView: View {
    let game: Game
    let remoteIGDBID: Int?
    let estimatedMainHours: Int?
    let onUpdateGame: (Game) -> Void

    enum ProgressMode: String, CaseIterable, Identifiable {
        case percent = "Procent"
        case chapters = "Kapitel"

        var id: String { rawValue }
    }

    @State private var selectedMode: ProgressMode
    @State private var sliderValue: Double
    @State private var isDraggingSlider = false
    @State private var lastHapticMilestone = -1

    private let quickPercentages = [0, 25, 50, 75, 100]

    init(
        game: Game,
        remoteIGDBID: Int?,
        estimatedMainHours: Int?,
        onUpdateGame: @escaping (Game) -> Void
    ) {
        self.game = game
        self.remoteIGDBID = remoteIGDBID
        self.estimatedMainHours = estimatedMainHours
        self.onUpdateGame = onUpdateGame
        self._selectedMode = State(initialValue: game.todos.isEmpty ? .percent : .chapters)
        self._sliderValue = State(initialValue: Double(game.storyProgress?.percentage ?? 0))
    }

    private var currentPercent: Int {
        max(0, min(100, Int(sliderValue.rounded())))
    }

    private var currentProgress: GameStoryProgress {
        GameStoryProgress(percentage: currentPercent)
    }

    private var doneTodosCount: Int {
        game.todos.filter(\.isDone).count
    }

    private var totalTodosCount: Int {
        game.todos.count
    }

    private var todoPercent: Int {
        guard totalTodosCount > 0 else { return 0 }
        return Int(round((Double(doneTodosCount) / Double(totalTodosCount)) * 100))
    }

    private var accentColor: Color {
        currentPercent >= 100 ? .green : .red
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            headerRow

            switch selectedMode {
            case .percent:
                percentContent
            case .chapters:
                GameWalkthroughSectionView(
                    game: game,
                    remoteIGDBID: remoteIGDBID,
                    embedded: true,
                    onUpdateGame: onUpdateGame
                )
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .onChange(of: game.id) { _, _ in
            selectedMode = game.todos.isEmpty ? .percent : .chapters
            sliderValue = Double(game.storyProgress?.percentage ?? 0)
            isDraggingSlider = false
            lastHapticMilestone = -1
        }
        .onChange(of: game.storyProgress) { _, newProgress in
            if !isDraggingSlider {
                sliderValue = Double(newProgress?.percentage ?? 0)
            }
        }
    }

    // MARK: - Header & Segmented Pill Switcher

    private var headerRow: some View {
        HStack(spacing: 10) {
            Text("Framsteg")
                .font(.headline)
                .foregroundStyle(.primary)

            Spacer(minLength: 8)

            HStack(spacing: 2) {
                ForEach(ProgressMode.allCases) { mode in
                    let isSelected = selectedMode == mode
                    Button {
                        withAnimation(.spring(response: 0.24, dampingFraction: 0.85)) {
                            selectedMode = mode
                        }
                        UIImpactFeedbackGenerator(style: .light).impactOccurred()
                    } label: {
                        HStack(spacing: 4) {
                            Text(mode.rawValue)
                                .font(.caption.weight(.semibold))
                                .lineLimit(1)

                            if mode == .chapters && totalTodosCount > 0 {
                                Text("\(doneTodosCount)/\(totalTodosCount)")
                                    .font(.system(size: 10, weight: .bold).monospacedDigit())
                                    .foregroundStyle(isSelected ? .primary : .secondary)
                                    .padding(.horizontal, 5)
                                    .padding(.vertical, 1)
                                    .background(
                                        Capsule().fill(
                                            isSelected
                                                ? Color(.tertiarySystemFill)
                                                : Color.primary.opacity(0.06)
                                        )
                                    )
                            }
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(
                            Capsule().fill(
                                isSelected ? Color(.secondarySystemGroupedBackground) : Color.clear
                            )
                        )
                        .shadow(color: isSelected ? Color.black.opacity(0.14) : .clear, radius: 2, y: 1)
                        .foregroundStyle(isSelected ? Color.primary : Color.secondary)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(3)
            .background(Color(.tertiarySystemFill))
            .clipShape(Capsule())
        }
    }

    // MARK: - Percent Slider Mode

    private var percentContent: some View {
        VStack(alignment: .leading, spacing: 14) {
            // Top value row
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Main story")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.primary)

                    Text(currentProgress.stageLabel)
                        .font(.caption.weight(.medium))
                        .foregroundStyle(currentPercent >= 100 ? Color.green : Color.secondary)
                }

                Spacer()

                HStack(spacing: 8) {
                    if currentPercent > 0 {
                        Button {
                            sliderValue = 0
                            commitProgress(0)
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .font(.body)
                                .foregroundStyle(.tertiary)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("Nollställ framsteg")
                    }

                    Text("\(currentPercent) %")
                        .font(.title2.weight(.bold).monospacedDigit())
                        .foregroundStyle(
                            currentPercent >= 100
                                ? Color.green
                                : (currentPercent > 0 ? Color.primary : Color.secondary)
                        )
                }
            }

            // Native Slider
            Slider(
                value: $sliderValue,
                in: 0...100,
                step: 1,
                onEditingChanged: { editing in
                    isDraggingSlider = editing
                    if editing {
                        lastHapticMilestone = milestoneHit(for: currentPercent)
                    } else {
                        commitProgress(currentPercent)
                    }
                }
            )
            .tint(accentColor)
            .onChange(of: sliderValue) { _, newVal in
                guard isDraggingSlider else { return }
                let rounded = max(0, min(100, Int(newVal.rounded())))
                if let hit = milestoneHitOrNil(for: rounded), hit != lastHapticMilestone {
                    lastHapticMilestone = hit
                    UISelectionFeedbackGenerator().selectionChanged()
                }
            }

            // Quick preset chips
            HStack(spacing: 6) {
                ForEach(quickPercentages, id: \.self) { preset in
                    let isActive = currentPercent == preset
                    let chipColor: Color = preset == 100 ? .green : .red
                    Button {
                        withAnimation(.easeInOut(duration: 0.16)) {
                            sliderValue = Double(preset)
                        }
                        commitProgress(preset)
                        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
                    } label: {
                        Text("\(preset)%")
                            .font(.caption.weight(.semibold).monospacedDigit())
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 8)
                            .background(isActive ? chipColor : Color(.tertiarySystemFill))
                            .foregroundStyle(isActive ? Color.white : Color.primary)
                            .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }
            }

            // Estimated remaining hours
            if currentPercent > 0 && currentPercent < 100, let totalHours = estimatedMainHours, totalHours > 0 {
                let remaining = max(1, Int(round(Double(totalHours) * Double(100 - currentPercent) / 100.0)))
                HStack(spacing: 6) {
                    Image(systemName: "clock")
                        .font(.caption2.weight(.semibold))
                    Text("Ca \(remaining)h kvar av ~\(totalHours)h main story")
                        .font(.caption)
                }
                .foregroundStyle(.secondary)
            }

            // Subtle banner if chapters list also exists
            if totalTodosCount > 0 {
                HStack(spacing: 8) {
                    Image(systemName: "checklist")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.secondary)

                    Text("Kapitellistan (\(doneTodosCount)/\(totalTodosCount) · \(todoPercent) %) styr totalt framsteg i biblioteket.")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                        .lineLimit(2)

                    Spacer(minLength: 4)

                    Button("Visa kapitel") {
                        withAnimation(.spring(response: 0.24, dampingFraction: 0.85)) {
                            selectedMode = .chapters
                        }
                    }
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.red)
                    .buttonStyle(.plain)
                }
                .padding(.horizontal, 12)
                .padding(.vertical, 9)
                .background(Color(.tertiarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
        }
    }

    // MARK: - Helpers

    private func milestoneHit(for value: Int) -> Int {
        milestoneHitOrNil(for: value) ?? -1
    }

    private func milestoneHitOrNil(for value: Int) -> Int? {
        quickPercentages.contains(value) ? value : nil
    }

    private func commitProgress(_ percentage: Int) {
        let clamped = max(0, min(100, percentage))
        let nextProgress: GameStoryProgress? = clamped > 0 ? GameStoryProgress(percentage: clamped) : nil
        guard game.storyProgress != nextProgress else { return }

        var copy = game
        copy.storyProgress = nextProgress
        onUpdateGame(copy)
    }
}
