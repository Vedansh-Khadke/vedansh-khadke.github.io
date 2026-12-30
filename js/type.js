// Shows the first n characters of an element without changing its markup.
export function typer(root) {
  const nodes = [];
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let total = 0;
  while (walk.nextNode()) {
    const node = walk.currentNode;
    nodes.push({ node, text: node.data, at: total });
    total += node.data.length;
  }
  let shown = total;
  return {
    total,
    show(n) {
      n = Math.max(0, Math.min(total, Math.round(n)));
      if (n === shown) return;
      shown = n;
      for (const t of nodes) {
        const part = t.text.slice(0, Math.max(0, n - t.at));
        if (t.node.data !== part) t.node.data = part;
      }
    }
  };
}
