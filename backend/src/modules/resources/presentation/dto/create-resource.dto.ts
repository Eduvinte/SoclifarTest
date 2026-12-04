import { IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { ResourceType } from '../../domain/resource.entity';

export class CreateResourceDto {
  @IsString()
  @Length(2, 120)
  name!: string;

  @IsEnum(ResourceType)
  type!: ResourceType;

  @IsString()
  @Length(2, 120)
  site!: string;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  description?: string;
}
