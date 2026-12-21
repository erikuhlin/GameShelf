//
//  GameNotesCardView.swift
//  gameshelf
//

import SwiftUI
import UIKit

struct GameNotesCardView: View {
    let game: Game
    let onUpdateGame: (Game) -> Void

    private enum SaveState: Equatable {
        case idle
        case saving
        case saved
    }

    @State private var draftText: String = ""
    @State private var isEditing: Bool = false
    @State private var saveState: SaveState = .idle
    @State private var autosaveTask: Task<Void, Never>? = nil
    @State private var savedBadgeTask: Task<Void, Never>? = nil
    @State private var loadedLegacyIntoDraft: Bool = false
    @FocusState private var isEditorFocused: Bool

    private var placeholderText: String {
        if game.status == .completed {
            return "Skriv ditt omdöme eller minnen från spelet..."
        }
        return "Skriv en anteckning — var du slutade, tips eller tankar..."
    }

    /// Bevarar manuellt skrivna gamla progressNote-värden som inte auto-genererats av kapitellistan.
    private var legacyProgressNote: String? {
        guard let raw = game.progressNote?.trimmingCharacters(in: .whitespacesAndNewlines),
              !raw.isEmpty else {
            return nil
        }
        if raw.caseInsensitiveCompare("Alla uppdrag klara") == .orderedSame {
            return nil
        }
        if game.todos.contains(where: { $0.title.trimmingCharacters(in: .whitespacesAndNewlines).caseInsensitiveCompare(raw) == .orderedSame }) {
            return nil
        }
        let existingNotes = game.notes.trimmingCharacters(in: .whitespacesAndNewlines)
        if !existingNotes.isEmpty && existingNotes.localizedCaseInsensitiveContains(raw) {
            return nil
        }
        return raw
    }

    private var displayText: String {
        let trimmedNotes = game.notes.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmedNotes.isEmpty {
            return game.notes
        }
        if let legacy = legacyProgressNote {
            return legacy
        }
        return ""
    }

    private var showSeparateLegacyBanner: Bool {
        let hasMainNotes = !game.notes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        return hasMainNotes && legacyProgressNote != nil
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            headerRow

            if isEditing {
                editorView
            } else {
                readerView
            }

            if showSeparateLegacyBanner, let legacy = legacyProgressNote {
                legacyBanner(legacy)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Color(.secondarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .onAppear {
            syncDraftFromGame()
        }
        .onChange(of: game.id) { _, _ in
            autosaveTask?.cancel()
            savedBadgeTask?.cancel()
            isEditing = false
            isEditorFocused = false
            saveState = .idle
            syncDraftFromGame()
        }
        .onChange(of: game.notes) { _, _ in
            if !isEditing {
                syncDraftFromGame()
            }
        }
        .onChange(of: isEditorFocused) { _, focused in
            if !focused && isEditing {
                finishEditing()
            }
        }
        .onDisappear {
            autosaveTask?.cancel()
            commitIfChanged()
        }
        .toolbar {
            ToolbarItemGroup(placement: .keyboard) {
                if isEditorFocused {
                    Spacer()
                    Button("Klar") {
                        finishEditing()
                    }
                    .fontWeight(.semibold)
                }
            }
        }
    }

    // MARK: - Subviews

    private var headerRow: some View {
        HStack(spacing: 8) {
            Text("Anteckningar")
                .font(.headline)
                .foregroundStyle(.primary)

            Spacer()

            switch saveState {
            case .saving:
                Text("Sparar...")
                    .font(.caption2.weight(.medium))
                    .foregroundStyle(.secondary)
            case .saved:
                HStack(spacing: 3) {
                    Image(systemName: "checkmark")
                        .font(.system(size: 10, weight: .bold))
                    Text("Sparad")
                        .font(.caption2.weight(.semibold))
                }
                .foregroundStyle(.green)
            case .idle:
                if isEditing {
                    Button("Klar") {
                        finishEditing()
                    }
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.red)
                    .buttonStyle(.plain)
                } else if !displayText.isEmpty {
                    Button("Redigera") {
                        startEditing()
                    }
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.red)
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private var readerView: some View {
        VStack(alignment: .leading, spacing: 6) {
            Button {
                startEditing()
            } label: {
                if displayText.isEmpty {
                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: "pencil")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .padding(.top, 1)

                        Text(placeholderText)
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                            .multilineTextAlignment(.leading)

                        Spacer(minLength: 0)
                    }
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color(.tertiarySystemGroupedBackground))
                    .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                } else {
                    Text(displayText)
                        .font(.subheadline)
                        .lineSpacing(4)
                        .foregroundStyle(.primary)
                        .multilineTextAlignment(.leading)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(12)
                        .background(Color(.tertiarySystemGroupedBackground))
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                }
            }
            .buttonStyle(.plain)

            if !displayText.isEmpty, let updated = game.noteUpdatedAt {
                Text("Uppdaterad \(formattedRelativeDate(updated))")
                    .font(.caption2)
                    .foregroundStyle(.tertiary)
                    .padding(.horizontal, 2)
            }
        }
    }

    private var editorView: some View {
        VStack(alignment: .leading, spacing: 8) {
            TextField(placeholderText, text: $draftText, axis: .vertical)
                .lineLimit(4...12)
                .focused($isEditorFocused)
                .font(.subheadline)
                .lineSpacing(4)
                .padding(12)
                .background(Color(.tertiarySystemGroupedBackground))
                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(Color.red.opacity(0.45), lineWidth: 1.2)
                )
                .onChange(of: draftText) { _, _ in
                    scheduleAutosave()
                }

            HStack {
                Text("Autosparas automatiskt")
                    .font(.caption2)
                    .foregroundStyle(.tertiary)

                Spacer()

                if !draftText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    Button("Rensa") {
                        draftText = ""
                        scheduleAutosave()
                    }
                    .font(.caption.weight(.medium))
                    .foregroundStyle(.secondary)
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 2)
        }
    }

    private func legacyBanner(_ legacy: String) -> some View {
        HStack(alignment: .top, spacing: 8) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Tidigare läge")
                    .font(.caption2.weight(.bold))
                    .foregroundStyle(.secondary)
                Text("\"\(legacy)\"")
                    .font(.caption)
                    .foregroundStyle(.primary)
                    .lineLimit(2)
            }

            Spacer(minLength: 6)

            HStack(spacing: 10) {
                Button("Infoga") {
                    var copy = game
                    let separator = copy.notes.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "" : "\n\n"
                    copy.notes = copy.notes.trimmingCharacters(in: .whitespacesAndNewlines) + separator + legacy
                    copy.progressNote = nil
                    copy.noteUpdatedAt = Date()
                    draftText = copy.notes
                    loadedLegacyIntoDraft = false
                    onUpdateGame(copy)
                    showSavedBadge()
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(.red)
                .buttonStyle(.plain)

                Button("Stäng") {
                    var copy = game
                    copy.progressNote = nil
                    onUpdateGame(copy)
                }
                .font(.caption.weight(.medium))
                .foregroundStyle(.secondary)
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(Color(.tertiarySystemGroupedBackground))
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
    }

    // MARK: - Actions & Helpers

    private func syncDraftFromGame() {
        let trimmedNotes = game.notes.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmedNotes.isEmpty {
            draftText = game.notes
            loadedLegacyIntoDraft = false
        } else if let legacy = legacyProgressNote {
            draftText = legacy
            loadedLegacyIntoDraft = true
        } else {
            draftText = ""
            loadedLegacyIntoDraft = false
        }
    }

    private func startEditing() {
        syncDraftFromGame()
        isEditing = true
        DispatchQueue.main.async {
            isEditorFocused = true
        }
    }

    private func finishEditing() {
        autosaveTask?.cancel()
        isEditorFocused = false
        isEditing = false
        commitIfChanged()
    }

    private func scheduleAutosave() {
        autosaveTask?.cancel()
        saveState = .saving
        autosaveTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 750_000_000)
            guard !Task.isCancelled else { return }
            commitIfChanged()
        }
    }

    private func commitIfChanged() {
        let cleanDraft = draftText
        let needsLegacyClear = loadedLegacyIntoDraft && game.progressNote != nil
        let didNotesChange = cleanDraft != game.notes

        guard didNotesChange || needsLegacyClear else {
            if saveState == .saving {
                saveState = .idle
            }
            return
        }

        var copy = game
        copy.notes = cleanDraft
        if needsLegacyClear {
            copy.progressNote = nil
            loadedLegacyIntoDraft = false
        }
        copy.noteUpdatedAt = Date()
        onUpdateGame(copy)
        showSavedBadge()
    }

    private func showSavedBadge() {
        savedBadgeTask?.cancel()
        saveState = .saved
        savedBadgeTask = Task { @MainActor in
            try? await Task.sleep(nanoseconds: 1_800_000_000)
            guard !Task.isCancelled else { return }
            if saveState == .saved {
                saveState = .idle
            }
        }
    }

    private func formattedRelativeDate(_ date: Date) -> String {
        let formatter = RelativeDateTimeFormatter()
        formatter.locale = Locale(identifier: "sv_SE")
        formatter.unitsStyle = .short
        return formatter.localizedString(for: date, relativeTo: Date())
    }
}
