/**
 * React Native 0.88 removed InteractionManager. Since 0.81 it was off by default
 * (`disableInteractionManager`) and ran the task on the next tick, so this keeps exactly that.
 */
export const InteractionManager = {
  runAfterInteractions(task: () => void): { cancel: () => void } {
    const id = setTimeout(task, 0);
    return { cancel: () => clearTimeout(id) };
  },
};
