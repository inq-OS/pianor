/**
 * The name of a branch an agent makes (d042): `claude/<domain>/<role>/<feature code>-<topic>`, every level readable
 * lowercase words in kebab-case, the feature code (`ft_1_32`, `ft_Y_18`, `core_01`) only when one applies. Always three
 * levels below `claude/`, so a branch never shares its name with a folder of other branches. Other branches (the
 * maintainer's, the dependency bot's) are not judged.
 */
const WORDS = '[a-z0-9]+(?:-[a-z0-9]+)*';
const FEATURE = '(?:ft_(?:\\d+|Y)_\\d+|core_\\d+)';
const AGENT_BRANCH = new RegExp(`^claude/${WORDS}/${WORDS}/(?:${FEATURE}-)?${WORDS}$`);

export const BRANCH_RULE = 'claude/<domain>/<role>/<feature code>-<topic>, readable kebab-case words, e.g. claude/piece-maker/painter/ft_1_32-staff-colors (d042)';

/** Null when the name follows the rule or is not an agent's branch; otherwise what is wrong, for the person to read. */
export const branchNameProblem = (name: string): string | null => {
  if (!name.startsWith('claude/')) return null;
  return AGENT_BRANCH.test(name) ? null : `the branch "${name}" is not named ${BRANCH_RULE}`;
};
