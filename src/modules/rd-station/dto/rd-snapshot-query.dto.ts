import { ApiPropertyOptional } from '@nestjs/swagger';

export class RdSnapshotQueryDto {
  @ApiPropertyOptional({
    description: 'Quantidade de itens por pagina consultada na API do RD Station',
    example: 200,
    default: 200,
  })
  pageLimit?: string;
}
