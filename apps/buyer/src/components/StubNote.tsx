/** Marks something that a later task builds. That task takes this line out, and the last one deletes this file. */
export const StubNote = ({ task }: { task: string }) => (
  <p className="my-4 rounded-button border border-dashed border-control p-3 text-center text-sm text-muted">{task}</p>
);
