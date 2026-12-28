import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { User } from '@models/user.model';
import { Observable } from 'rxjs';
import { RuntimeConfigService } from './runtime-config.service';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  private readonly runtimeConfig = inject(RuntimeConfigService);

  private get apiUrl(): string {
    return this.runtimeConfig.apiUrl;
  }

  constructor(private http: HttpClient) {}

  getProfile(context?: HttpContext): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/users/me`, { context });
  }
}
