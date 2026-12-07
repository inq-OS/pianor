---
id: "ft_1_34"
title: "The telephone: the teacher's new piece calls the student to learn it"
scope: "An old telephone in the room rings while the teacher's curriculum holds a piece whose learning has not begun; pressed, it opens that piece in bar-by-bar learning (ft_1_32)"
effort: "simple"
status: "built: the call's rule, the painted telephone on the round table with its ringing look, the press that opens the learning, with unit and end-to-end tests; the ring heard as it starts (ft_1_42)"
completeness: 85
depends_on: ["ft_1_32", "ft_1_26"]
---
# ft_1_34: The telephone

The teacher gives a piece on the curriculum ([ft_1_26](ft_1_26-teachers-screen.md)); the old telephone in the room rings, and a press on it opens the piece to be learned bar by bar ([ft_1_32](ft_1_32-learn-a-piece-bar-by-bar.md)). Decision: [d279](../decisions/game.md#d279). Index: [FEATURES.md](FEATURES.md).

AX-0: the call leads straight to reading and playing the teacher's piece. AX-2: the ring is a fact (a new piece), never praise.

## Rules

1. **The call** (`phoneCall` in `src/core/curriculum/phoneCall.ts`): the telephone rings while the curriculum holds a piece the game has, not learned and whose learning has not begun; the call is about the one due first, the higher priority on the same day. With no new piece it does not ring, and a press picks up the most urgent piece still being learned. With every curriculum piece learned it is quiet. While it does not ring, a press opens the deliverers a parent offered as a bubble, the teacher's call among them (ft_Y_17.AC24); with no deliverer it answers the teacher's call, and with none of either it does nothing.
2. **The press** opens the call's piece on the practice screen in learning (`PracticeData.learn`), as Kiur's Learn does.
3. **Where it stands:** a brass and black candlestick telephone on the small round table by the bed, painted into the room's picture (`telephone` in `roomSet.ts`; its box `ROOM.phone`, `roomPlan().phone`). While it rings, arcs of sound beside its mouthpiece, near then far, are laid over it in turn (`phoneArt.ts`); a short ring is heard as it starts ringing ([ft_1_42](ft_1_42-sound-effects.md)).

## Acceptance criteria

- **ft_1_34.AC1** The telephone rings while a curriculum piece's learning has not begun, and is quiet with no curriculum or once every piece in it is learned.
- **ft_1_34.AC2** The call is about the new piece due first (the higher priority on the same day); with none new, the most urgent piece being learned, without a ring; a piece the game does not have never calls.
- **ft_1_34.AC3** The telephone stands on the room's round table in its place and shows a ringing look; a press opens the call's piece in learning, or the assigned lesson when the call is a lesson's.

## TODO

- The room rings for an assigned lesson as for a new piece (`telephoneCall`, [core_16](core_16-curriculum-plans.md) slice 2): the ringing label says a lesson, and the answer opens the lesson.
