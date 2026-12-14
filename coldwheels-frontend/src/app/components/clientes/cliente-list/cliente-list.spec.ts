import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ClienteList } from './cliente-list';

describe('ClienteList', () => {
  let component: ClienteList;
  let fixture: ComponentFixture<ClienteList>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ClienteList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([])
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ClienteList);
    component = fixture.componentInstance;
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/clientes').flush([{
      id: 1, nome: 'Cliente de teste', email: 'cliente@example.org', municipio: 'Palmas',
      uf: 'TO', dataCadastro: '2026-12-01'
    }]);
    http.expectOne('/api/clientes/contas-pendentes').flush([
      { id: 'nova', nome: 'Nova conta', email: 'nova@example.org' }
    ]);
    http.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('mostra contas criadas antes do cadastro completo', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('nova@example.org');
  });

  it('deve carregar a base de clientes', () => {
    expect(component.clientes().map(cliente => cliente.nome)).toEqual(['Cliente de teste']);
  });
});
