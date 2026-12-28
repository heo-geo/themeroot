// Tailwind-style names agents reach for; the theme defines none of them.
const UTILITY_CLASSES = new Set(`flex flex-col flex-row inline-flex grid hidden block inline-block
  align-center align-start align-end justify-center justify-between justify-end
  wrap flex-shrink-0 min-w-0 relative m-0 p-0 gap-xxs gap-xs gap-sm gap-md gap-lg
  gap-xl p-sm p-md p-lg p-xl py-sm py-md py-lg py-xl px-sm px-md px-lg px-xl
  text-left text-center text-right font-semibold font-medium no-underline
  color-primary font-bold leading-tight leading-snug text-sm text-base
  color-inherit overflow-hidden list-none border-none rounded-sm rounded-md
  rounded-lg object-cover aspect-square w-full h-full fit-height cursor-pointer
  bg-transparent appearance-none flex-1`
    .split(/\s+/)
    .filter(Boolean));
export const findUtilityClassReferences = (content) => {
    const patterns = [
        /\b(?:class|className)\s*=\s*\{?\s*(["'`])([\s\S]*?)\1/g,
        /\bassign\s+\w*class\w*\s*=[^\n]*?(["'])(.*?)\1/g,
        /\b(?:class\w*|icon_class|placeholder_svg_tag)\s*:\s*(["'])(.*?)\1/g,
        /\bclassList\.(?:add|remove|toggle|replace)\(\s*(["'`])(.*?)\1/g,
    ];
    return patterns.flatMap((pattern) => [...content.matchAll(pattern)].flatMap((match) => {
        const value = match[2] ?? '';
        const masked = value.replace(/\{%[\s\S]*?%\}|\{\{[\s\S]*?\}\}/g, (tag) => ' '.repeat(tag.length));
        return [...masked.matchAll(/[\w:-]+/g)].flatMap((token) => {
            const name = token[0];
            const bare = name.replace(/^(?:mt|ml|md|mdh):/, '');
            return UTILITY_CLASSES.has(bare)
                ? [
                    {
                        name,
                        index: match.index + match[0].indexOf(value) + token.index,
                    },
                ]
                : [];
        });
    }));
};
