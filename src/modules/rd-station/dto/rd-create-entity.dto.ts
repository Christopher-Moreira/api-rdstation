import { ApiProperty } from '@nestjs/swagger';

export class RdCreateEntityDto {
  @ApiProperty({
    description: 'Payload enviado ao recurso do RD Station dentro de data',
    example: {
      name: 'Maria Silva',
      email: 'maria@example.com',
    },
    additionalProperties: true,
    type: 'object',
  })
  data!: Record<string, unknown>;
}
