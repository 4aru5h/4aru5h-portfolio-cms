/** The syntax tree of `give n * factorial(n - 1);`. The page labels it and the field draws it. */
export interface TreeNode {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
  r: number;
}

export const TREE: TreeNode[] = [
  { id: 'give', text: 'give', x: 0, y: 0.94, z: 0, r: 0.15 },
  { id: 'mul', text: '*', x: 0, y: 0.36, z: 0.06, r: 0.21 },
  { id: 'n', text: 'n', x: -0.62, y: -0.16, z: -0.1, r: 0.14 },
  { id: 'call', text: 'factorial( )', x: 0.42, y: -0.18, z: 0.12, r: 0.24 },
  { id: 'sub', text: '-', x: 0.2, y: -0.74, z: 0, r: 0.16 },
  { id: 'n2', text: 'n', x: -0.34, y: -1.1, z: 0.1, r: 0.11 },
  { id: 'one', text: '1', x: 0.72, y: -1.12, z: -0.1, r: 0.11 },
];
