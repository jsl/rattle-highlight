export const lessons = [
  ["Identity", "Return the input", "Given a value x of any type A, can you return a value of that same type? Check the proof, then try replacing x on the last line with y.",
`-- A can be any type
id : (A : Type 0) → A → A
id A x = x`],
  ["Pairing", "Build a pair", "A pair keeps both inputs in order. Swap a and b on the last line and see why their types matter.",
`pair : (A B : Type 0) →
  A → B → A × B
pair A B a b = (a, b)`],
  ["False claim", "Find the mistake", "Can a value of type A stand in for any B? Check this claim to see where the mismatch occurs.",
`impossible : (A B : Type 0) →
  A → B
impossible A B x = x`],
  ["Missing term", "Choose the right input", "Replace ?goal with a value of type B. Check the incomplete proof to see which values are available.",
`choose : (A B : Type 0) →
  A → B → B
choose A B a b = ?goal`, "b"],
  ["Composition", "Connect A to C", "Given a way to get from A to B and another from B to C, fill the hole to turn x into a value of type C.",
`chain : (A B C : Type 0) →
  (A → B) → (B → C) → A → C
chain A B C f g x = ?goal`, "g (f x)"],
  ["HTTP framing", "One split, two facts", "Our HTTP chunk parser proves that two valid splits agree on both the consumed bytes and the remainder. This exercise isolates the final pairing step. Given both facts, return them together.",
`-- Prefix and Rest are facts
split : (Prefix Rest : Type 0) →
  Prefix → Rest → Prefix × Rest
split Prefix Rest p r = ?goal`, "(p, r)"],
  ["Scratchpad", "Write a proof", "Try a standalone declaration. Use the arrow key above the editor to insert →.", ""]
]
