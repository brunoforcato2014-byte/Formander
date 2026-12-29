//! Formander verification against the pinned Phase engine, not a replacement rules implementation.
use engine::game::scenario::{GameRunner, GameScenario, P0, P1};
use engine::game::visibility::filter_state_for_viewer;
use engine::types::actions::GameAction;
use engine::types::format::FormatConfig;
use engine::types::game_state::PersistedGameState;
use engine::types::phase::Phase;
use engine::types::player::PlayerId;
use std::collections::HashSet;

#[test]
fn commander_has_four_distinct_seats_and_forty_life() {
    let state = GameScenario::new_with_format(FormatConfig::commander(), 4, 42).build();
    let players = &state.state().players;
    assert_eq!(players.len(), 4);
    assert_eq!(players.iter().map(|p| p.id).collect::<HashSet<_>>().len(), 4);
    assert!(players.iter().all(|p| p.life == 40));
}

#[test]
fn opponent_hand_identity_is_absent_from_each_other_seat_projection() {
    let mut scenario = GameScenario::new_with_format(FormatConfig::commander(), 4, 42);
    scenario.with_cards_in_hand(P1, &["FORMANDER_PRIVATE_SENTINEL"]);
    let runner = scenario.build();
    for seat in [P0, PlayerId(2), PlayerId(3)] {
        let view = filter_state_for_viewer(runner.state(), seat);
        let payload = serde_json::to_string(&view).expect("serialize projection");
        assert!(!payload.contains("FORMANDER_PRIVATE_SENTINEL"), "leaked to seat {}", seat.0);
    }
    let owner_view = filter_state_for_viewer(runner.state(), P1);
    assert!(serde_json::to_string(&owner_view).unwrap().contains("FORMANDER_PRIVATE_SENTINEL"));
}

#[test]
fn priority_transition_survives_trusted_save_restore() {
    let mut scenario = GameScenario::new_with_format(FormatConfig::commander(), 4, 42);
    scenario.at_phase(Phase::PreCombatMain);
    let mut runner = scenario.build();
    runner.act(GameAction::PassPriority).expect("engine accepts priority pass");
    let before = runner.state();
    let saved = serde_json::to_string(&PersistedGameState::capture(before.clone()))
        .expect("serialize trusted state");
    let restored = serde_json::from_str::<PersistedGameState>(&saved)
        .expect("decode trusted state")
        .into_game_state()
        .expect("restore trusted state");
    assert_eq!(restored.players.len(), 4);
    assert_eq!(restored.active_player, before.active_player);
    assert_eq!(restored.priority_player, before.priority_player);
    assert_eq!(restored.waiting_for, before.waiting_for);
    let mut continued = GameRunner::from_state(restored);
    continued.act(GameAction::PassPriority).expect("continue after restore");
}
