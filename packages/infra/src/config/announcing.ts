// A use case that, when it makes its change, has the jobs that change saved run
// soon.
export const announcing =
  (onJobQueued: () => void) =>
  <Given extends unknown[], Result extends Readonly<{ outcome: string }>>(
    // The outcome that says the change was made.
    made: Result["outcome"],
    useCase: (...given: Given) => Promise<Result>,
  ) =>
  async (...given: Given): Promise<Result> => {
    const result = await useCase(...given);
    if (result.outcome === made) onJobQueued();
    return result;
  };
