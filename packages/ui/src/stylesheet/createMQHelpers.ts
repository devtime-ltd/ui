import type { MQCondition, MQMediaQuery } from "./condition";

export type MQHelpers<Theme extends string = string> = ((condition: MQCondition<Theme>) => MQMediaQuery) & {
  readonly minWidth: (width: number) => MQMediaQuery;
  readonly maxWidth: (width: number) => MQMediaQuery;
  readonly minHeight: (height: number) => MQMediaQuery;
  readonly maxHeight: (height: number) => MQMediaQuery;
};

export function createMQHelpers<Theme extends string = string>(sheet: {
  readonly media: (condition: MQCondition<Theme>) => MQMediaQuery;
}): MQHelpers<Theme> {
  const { media } = sheet;

  return Object.assign((condition: MQCondition<Theme>) => media(condition), {
    minWidth: (width: number) => media({ minWidth: width }),
    maxWidth: (width: number) => media({ maxWidth: width }),
    minHeight: (height: number) => media({ minHeight: height }),
    maxHeight: (height: number) => media({ maxHeight: height }),
  });
}
