import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { serverApiUrl } from 'app/config';

export interface Logout {
  logoutUrl: string;
}

@Service()
export class LoginOAuth2Service {
  private readonly http = inject(HttpClient);

  login(): void {
    const authorizationUrl = new URL('oauth2/authorization/oidc', document.baseURI);
    if (authorizationUrl.port === '4200') {
      authorizationUrl.port = '8761';
    }
    location.href = authorizationUrl.href;
  }

  logout(): Observable<Logout> {
    return this.http.post<Logout>(`${serverApiUrl}api/logout`, {});
  }
}
