import { ApiPropertyOptional } from '@nestjs/swagger';

export class RdRefreshTokenDto {
  @ApiPropertyOptional({
    description: 'Refresh token opcional. Se omitido, usa o token carregado no ambiente',
    example: 'refresh_token_123',
  })
  refreshToken?: string;
}
