import StarterKit from "@tiptap/starter-kit";
// Share one schema between the editor and the API's persisted-content validation.
export const extensions = () => [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: false,
    code: false,
    codeBlock: false,
    strike: false,
    blockquote: false,
    horizontalRule: false,
    trailingNode: false, // Avoid changing saved documents merely by opening them.
  }),
];
