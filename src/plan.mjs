// A short set still covers different topics in a combined source-plan step.
export function planQuestions(course, progress, unit, count = 3) {
  const pool = course.questions.filter(
    (q) => unit.topicIds.includes(q.topic) && q.source.kind === "author",
  );
  const attempts = progress.attempts || [];
  const history = (id) => attempts.filter((a) => a.qid === id);
  const rank = (q) => {
    const h = history(q.id);
    return h.length ? (h.at(-1).correct ? 10 + h.length : h.length - 1) : -1;
  };
  const topicCount = (id) =>
    attempts.filter((a) => pool.some((q) => q.id === a.qid && q.topic === id))
      .length;
  const topics = [...unit.topicIds].sort(
    (a, b) => topicCount(a) - topicCount(b),
  );
  const queues = topics.map((id) =>
    pool
      .filter((q) => q.topic === id && q.type !== "open")
      .sort((a, b) => rank(a) - rank(b)),
  );
  const written = pool
    .filter((q) => q.type === "open")
    .sort(
      (a, b) =>
        history(a.id).length - history(b.id).length ||
        topicCount(a.topic) - topicCount(b.topic),
    )[0];
  const result = [],
    objectiveLimit = count - (written ? 1 : 0);
  while (result.length < objectiveLimit && queues.some((q) => q.length))
    for (const queue of queues) {
      if (queue.length && result.length < objectiveLimit)
        result.push(queue.shift());
    }
  if (written) result.push(written);
  return result;
}
