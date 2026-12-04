export enum ResourceType {
  MEETING_ROOM = 'MEETING_ROOM',
  AV_EQUIPMENT = 'AV_EQUIPMENT',
  VISITOR_PARKING = 'VISITOR_PARKING',
}

export class Resource {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly type: ResourceType,
    readonly site: string,
    readonly active: boolean,
    readonly createdAt: Date,
    readonly updatedAt: Date,
    readonly description?: string,
  ) {}
}
