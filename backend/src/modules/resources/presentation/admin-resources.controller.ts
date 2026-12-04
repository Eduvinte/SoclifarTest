import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { Roles } from '../../auth/presentation/decorators';
import { CreateResourceUseCase } from '../application/use-cases/create-resource.use-case';
import { ListAllResourcesUseCase } from '../application/use-cases/list-all-resources.use-case';
import { UpdateResourceUseCase } from '../application/use-cases/update-resource.use-case';
import { CreateResourceDto } from './dto/create-resource.dto';
import { UpdateResourceDto } from './dto/update-resource.dto';

@Controller('admin/resources')
@Roles('ADMIN')
export class AdminResourcesController {
  constructor(
    private readonly createResource: CreateResourceUseCase,
    private readonly updateResource: UpdateResourceUseCase,
    private readonly listAllResources: ListAllResourcesUseCase,
  ) {}

  @Get()
  list() {
    return this.listAllResources.execute();
  }

  @Post()
  create(@Body() dto: CreateResourceDto) {
    return this.createResource.execute(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResourceDto,
  ) {
    return this.updateResource.execute(id, dto);
  }
}
