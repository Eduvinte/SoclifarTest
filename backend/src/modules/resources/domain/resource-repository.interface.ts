import { Resource, ResourceType } from './resource.entity';

export interface CreateResourceData {
  name: string;
  type: ResourceType;
  site: string;
  description?: string;
}

export interface UpdateResourceData {
  name?: string;
  type?: ResourceType;
  site?: string;
  description?: string;
  active?: boolean;
}

export interface ResourceRepositoryPort {
  findById(id: string): Promise<Resource | null>;
  findActive(): Promise<Resource[]>;
  findAll(): Promise<Resource[]>;
  create(data: CreateResourceData): Promise<Resource>;
  update(id: string, data: UpdateResourceData): Promise<Resource | null>;
}

export const RESOURCE_REPOSITORY = Symbol('RESOURCE_REPOSITORY');
