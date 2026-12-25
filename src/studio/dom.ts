/** The studio's one way to make an element (ft_1_43, d328: plain DOM): its attributes, `on...` listeners and children. */
export type Child = Node | string | null | false;
type Props = Record<string, string | boolean | undefined | ((e: Event) => void)>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on') && typeof value === 'function') node.addEventListener(name.slice(2), value);
    else if (name === 'class') node.className = String(value);
    else if (value !== undefined && value !== false && typeof value !== 'function') node.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children) if (child !== null && child !== false) node.append(child);
  return node;
}

/** A colour as CSS hex. */
export const hex = (colour: number): string => `#${colour.toString(16).padStart(6, '0')}`;

const SVG = 'http://www.w3.org/2000/svg';
/** An SVG element with its attributes and children. */
export function svg(tag: string, attrs: Record<string, string | number>, ...children: (SVGElement | string)[]): SVGElement {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  for (const c of children) node.append(c);
  return node;
}
