const compare = (left, right) => {
  const a = left.toLowerCase();
  const b = right.toLowerCase();
  return a < b ? -1 : a > b ? 1 : 0;
};

const sortExports = {
  meta: {
    type: "layout",
    fixable: "code",
    schema: [],
    messages: {
      members: "Sort named exports alphabetically by their exported names.",
      declarations: "Sort consecutive re-exports alphabetically by module path.",
    },
  },
  create(context) {
    const source = context.sourceCode;
    const comments = source.getAllComments();
    const members = (node) => node.specifiers ?? [];
    const name = (specifier) => specifier.exported.name ?? specifier.exported.value;
    const sortedMembers = (node) => [...members(node)].sort((a, b) => compare(name(a), name(b)));
    const sameOrder = (before, after) => before.every((node, index) => node === after[index]);
    const reportGroup = (nodes) => {
      const ordered = [...nodes].sort((a, b) =>
        compare(a.source?.value ?? "", b.source?.value ?? ""),
      );
      const pathsChanged = !sameOrder(nodes, ordered);
      const membersChanged = nodes.some((node) => !sameOrder(members(node), sortedMembers(node)));
      if (!pathsChanged && !membersChanged) return;
      const range = [nodes[0].range[0], nodes.at(-1).range[1]];
      const hasComments = comments.some(
        (comment) => comment.range[0] >= range[0] && comment.range[1] <= range[1],
      );
      const render = (node) => {
        const text = source.getText(node);
        const specifiers = members(node);
        if (specifiers.length < 2) return text;
        const start = specifiers[0].range[0] - node.range[0];
        const end = specifiers.at(-1).range[1] - node.range[0];
        return (
          text.slice(0, start) +
          sortedMembers(node)
            .map((specifier) => source.getText(specifier))
            .join(", ") +
          text.slice(end)
        );
      };
      context.report({
        node: nodes[0],
        messageId: pathsChanged ? "declarations" : "members",
        // One fix sorts both paths and members, avoiding overlapping fixer ranges.
        // Comments can belong to specific exports; leave those fixes to the author.
        fix: hasComments
          ? null
          : (fixer) => fixer.replaceTextRange(range, ordered.map(render).join("\n")),
      });
    };
    return {
      Program(node) {
        let group = [];
        const flush = () => {
          if (group.length) reportGroup(group);
          group = [];
        };
        for (const statement of node.body) {
          if (
            (statement.type !== "ExportNamedDeclaration" &&
              statement.type !== "ExportAllDeclaration") ||
            !statement.source
          ) {
            flush();
            if (statement.type === "ExportNamedDeclaration") reportGroup([statement]);
            continue;
          }
          if (group.length) {
            const between = source.text.slice(group.at(-1).range[1], statement.range[0]);
            // Preserve explicitly separated groups and comment ownership.
            if (/\S|\r?\n[\t ]*\r?\n/.test(between)) flush();
          }
          group.push(statement);
        }
        flush();
      },
    };
  },
};

export default { meta: { name: "movia" }, rules: { "sort-exports": sortExports } };
