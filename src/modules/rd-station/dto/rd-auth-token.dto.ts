import { ApiProperty } from '@nestjs/swagger';

export class RdAuthTokenDto {
  @ApiProperty({
    description: 'Authorization code retornado pelo OAuth2 do RD Station',
    example: 'rd_oauth_code_123',
  })
  code!: string;
}
