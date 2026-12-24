/** The studio's one way to make an element (ft_1_43, d328: plain DOM): its attributes, `on...` listeners and children. */
type Child = Node | string | null | false;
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
export type H = typeof h;
