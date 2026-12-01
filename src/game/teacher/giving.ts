/**
 * An own piece given from the manager's page (ft_Y_19.AC5), waiting on the teacher's screen for the player whose curriculum
 * it goes on. Plain state, not a scene's, so the screens that set and clear it need not import one another.
 * AX-3 provisional: one piece waits at a time; leaving or locking the teacher's screen lets it go.
 */
export const giving: { piece: string | null } = { piece: null };
