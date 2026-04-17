import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RdWebhookPayloadDto {
  @ApiProperty({
    description: 'Tipo do evento recebido do webhook do RD Station',
    example: 'crm_contact_created',
  })
  event_type!: string;

  @ApiPropertyOptional({
    description: 'Tipo da entidade afetada',
    example: 'contact',
  })
  entity_type?: string;

  @ApiPropertyOptional({
    description: 'Identificador da entidade no RD Station',
    example: 'abc123',
  })
  entity_id?: string;

  @ApiPropertyOptional({
    description: 'Timestamp do evento',
    example: '2026-04-17T15:30:00.000Z',
  })
  timestamp?: string;

  @ApiPropertyOptional({
    description: 'Payload complementar do evento',
    type: 'object',
    additionalProperties: true,
  })
  data?: Record<string, unknown>;
}
