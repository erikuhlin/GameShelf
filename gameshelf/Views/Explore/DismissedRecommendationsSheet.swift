//
//  DismissedRecommendationsSheet.swift
//  gameshelf
//

import SwiftUI

struct DismissedRecommendationsSheet: View {
    @Environment(\.dismiss) private var dismiss
    @EnvironmentObject var profile: ProfileStore
    @State private var showingClearAlert = false

    private static let dateFormatter: DateFormatter = {
        let f = DateFormatter()
        f.locale = Locale(identifier: "sv_SE")
        f.dateStyle = .medium
        return f
    }()

    var body: some View {
        NavigationStack {
            Group {
                if profile.dismissedRecommendations.isEmpty {
                    emptyState
                } else {
                    List {
                        Section {
                            ForEach(profile.dismissedRecommendations) { item in
                                row(for: item)
                                    .listRowBackground(Color.neutralSurface)
                                    .swipeActions(edge: .trailing, allowsFullSwipe: true) {
                                        Button {
                                            withAnimation {
                                                profile.restoreDismissedRecommendation(igdbID: item.igdbID)
                                            }
                                        } label: {
                                            Label("Återställ", systemImage: "arrow.uturn.backward")
                                        }
                                        .tint(.green)
                                    }
                            }
                        } header: {
                            Text("Dolda titlar visas inte i För dig eller Spelkompassen.")
                                .textCase(nil)
                                .font(.caption)
                                .foregroundStyle(Color.textSecondary)
                        }
                    }
                    .listStyle(.insetGrouped)
                    .scrollContentBackground(.hidden)
                }
            }
            .background(Color.neutralBackground.ignoresSafeArea())
            .navigationTitle("Dolda titlar")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    if !profile.dismissedRecommendations.isEmpty {
                        Button("Återställ alla", role: .destructive) {
                            showingClearAlert = true
                        }
                        .foregroundStyle(Color.brandRed)
                    }
                }
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Klar") {
                        dismiss()
                    }
                    .bold()
                }
            }
            .alert("Återställ alla dolda titlar?", isPresented: $showingClearAlert) {
                Button("Avbryt", role: .cancel) {}
                Button("Återställ alla", role: .destructive) {
                    withAnimation {
                        profile.clearAllDismissedRecommendations()
                    }
                }
            } message: {
                Text("Alla \(profile.dismissedRecommendations.count) borttagna titlar kan då dyka upp i För dig igen vid nästa uppdatering.")
            }
        }
    }

    private var emptyState: some View {
        VStack(spacing: 12) {
            Image(systemName: "eye.slash")
                .font(.system(size: 36))
                .foregroundStyle(Color.textSecondary.opacity(0.7))

            Text("Inga dolda titlar")
                .font(.headline)
                .foregroundStyle(Color.textPrimary)

            Text("Tryck på × på ett kort i För dig eller håll inne för att dölja spel du inte är intresserad av.")
                .font(.subheadline)
                .foregroundStyle(Color.textSecondary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, 32)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private func row(for item: DismissedRecommendation) -> some View {
        HStack(spacing: 12) {
            Group {
                if let url = item.coverURL {
                    AsyncImage(url: url) { phase in
                        switch phase {
                        case .success(let img):
                            img.resizable().aspectRatio(contentMode: .fill)
                        default:
                            placeholderCover
                        }
                    }
                } else {
                    placeholderCover
                }
            }
            .frame(width: 40, height: 52)
            .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))

            VStack(alignment: .leading, spacing: 3) {
                Text(item.title)
                    .font(.subheadline.bold())
                    .foregroundStyle(Color.textPrimary)
                    .lineLimit(2)

                Text("Dold \(Self.dateFormatter.string(from: item.dismissedAt))")
                    .font(.caption)
                    .foregroundStyle(Color.textSecondary)
            }

            Spacer(minLength: 8)

            Button {
                withAnimation {
                    profile.restoreDismissedRecommendation(igdbID: item.igdbID)
                }
                UIImpactFeedbackGenerator(style: .light).impactOccurred()
            } label: {
                Text("Återställ")
                    .font(.caption.bold())
                    .foregroundStyle(Color.textPrimary)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(Color.white.opacity(0.08), in: Capsule())
            }
            .buttonStyle(.plain)
        }
        .padding(.vertical, 2)
    }

    private var placeholderCover: some View {
        Color(hex: "#2C2C2E")
            .overlay(
                Image(systemName: "gamecontroller.fill")
                    .font(.caption)
                    .foregroundStyle(Color.white.opacity(0.25))
            )
    }
}
