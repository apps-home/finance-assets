# Testes derivados das regras de negócio

Objetivo: o teste existe porque uma regra de negócio existe, não porque uma função existe. Assim o teste continua certo mesmo quando a implementação muda, e uma regra sem teste é detectada automaticamente.

## 1. Regras primeiro

`docs/BUSINESS_RULES.md` lista as regras com ID estável (`RN-001`...). Boas regras são verificáveis: dizem entrada, condição e resultado.

- Ruim: "O app deve ser seguro com tentativas de login."
- Bom: "RN-004: Após 5 tentativas erradas seguidas, novas tentativas são recusadas por 30s; o prazo dobra a cada novo bloqueio."

Para cada regra, derive os casos antes de implementar:

1. Caminho feliz (a regra é respeitada)
2. Violação (a regra é quebrada e o erro esperado acontece)
3. Bordas (limite exato, vazio, tamanho máximo, unicode, tempo/expiração, concorrência quando fizer sentido)
4. Efeitos colaterais (o que mais deve ou não deve acontecer: log, clipboard, persistência)

## 2. Convenção de nomes (rastreabilidade)

O ID da regra vai no **nome do teste**:

- Rust: `fn rn_004_bloqueia_apos_cinco_tentativas_erradas()`
- TypeScript: `it('RN-004: mostra o tempo de bloqueio após 5 erros', ...)`

`python scripts/check_rule_coverage.py --rules docs/BUSINESS_RULES.md --tests src-tauri/src src-tauri/tests src` falha (exit 1) se alguma regra não tiver nenhum teste. Regras adiadas são marcadas com `[ADIADA]` na linha da regra e ignoradas. Rode o script no fim de cada etapa e no CI.

## 3. Pirâmide

| Camada | O que cobre | Ferramenta | Quantidade |
|---|---|---|---|
| Domínio e use cases | Regras puras, sem Tauri nem I/O real | `cargo test` com fakes | A maioria |
| Integração Rust | Repositório real em SQLite `:memory:`, migrações, fluxo de vários use cases | `cargo test` em `src-tauri/tests/` | Média |
| Contrato dos commands | Formato de entrada/saída e códigos de erro | `tauri::test` (feature `test`) | Poucos, por command |
| Frontend | Fluxos do usuário e tratamento de erro por `code` | Vitest + Testing Library + `mockIPC` | Por fluxo crítico |
| E2E smoke (opcional) | App real abre, fluxo principal funciona | `tauri-driver` (WebDriver) | 1 a 3 |

## 4. Test doubles (design para testar)

Tudo que depende de tempo, SO ou I/O entra por trait e tem um fake:

```rust
pub trait Clock { fn now(&self) -> DateTime<Utc>; }
pub struct FakeClock(Arc<Mutex<DateTime<Utc>>>);
impl FakeClock { pub fn advance(&self, d: Duration) { *self.0.lock().unwrap() += d; } }
```

Isso permite testar regras com tempo (bloqueio, expiração, auto-lock, limpeza do clipboard) sem `sleep`.

## 5. Exemplos

Rust (use case com fakes):

```rust
#[test]
fn rn_004_bloqueia_apos_cinco_tentativas_erradas() {
    let clock = FakeClock::now();
    let uc = Authenticate::new(InMemoryUserRepo::with_user("ana", "senha-correta"), clock.clone());

    for _ in 0..5 {
        assert!(matches!(uc.execute("ana", "errada"), Err(AppError::InvalidCredentials)));
    }
    assert!(matches!(uc.execute("ana", "senha-correta"), Err(AppError::TooManyAttempts { .. })));

    clock.advance(Duration::seconds(31));
    assert!(uc.execute("ana", "senha-correta").is_ok()); // borda: libera após o prazo
}
```

Propriedades (regras com muitos valores possíveis), com `proptest`:

```rust
proptest! {
    #[test]
    fn rn_010_criptografar_e_descriptografar_devolve_o_original(data in ".{0,2048}") {
        let enc = encrypt(&key, data.as_bytes()).unwrap();
        prop_assert_eq!(decrypt(&key, &enc).unwrap(), data.as_bytes());
    }
}
```

Frontend (mock do IPC, sem Tauri real):

```ts
import { mockIPC, clearMocks } from '@tauri-apps/api/mocks';

afterEach(() => clearMocks());

it('RN-007: oculta o valor revelado após o timeout', async () => {
  vi.useFakeTimers();
  mockIPC((cmd) => (cmd === 'reveal_secret' ? 'valor-secreto' : undefined));
  render(<ItemDetail id="1" />);

  await userEvent.click(screen.getByRole('button', { name: /revelar/i }));
  expect(await screen.findByText('valor-secreto')).toBeInTheDocument();

  vi.advanceTimersByTime(15_000);
  expect(screen.queryByText('valor-secreto')).not.toBeInTheDocument();
});
```

Teste de erro por `code` (a UI reage ao código estável, não ao texto):

```ts
mockIPC(() => { throw { code: 'ITEM_NAME_EMPTY', message: 'x' }; });
```

## 6. O que evitar

- Teste que repete a implementação (reimplementa a conta no `expect`). Use valores esperados escritos à mão.
- Asserções sobre mocks ("foi chamado 1 vez") quando o resultado observável existe.
- Snapshot de componente inteiro como substituto de asserção de comportamento.
- `sleep` em teste: use fake clock / fake timers.
- Teste que passa sem a implementação. **Rode o teste e veja falhar antes de implementar**; um teste que nunca falhou não prova nada.
- Gerar testes depois do código só para "subir cobertura": cobertura mede linhas executadas, não regras verificadas.

## 7. Cobertura e qualidade

- Rastreabilidade de regras (script) é a métrica principal: 100% das regras ativas com teste.
- Cobertura de linhas como apoio: `cargo llvm-cov` e `vitest --coverage`. Meta sugerida: ≥ 90% em `domain/` e `application/`, sem exigir em UI de apresentação.
- Opcional, para código crítico (crypto, regras de bloqueio): `cargo mutants` para confirmar que os testes realmente falham quando o código é alterado.

## 8. Quando uma regra muda

1. Atualize `BUSINESS_RULES.md` (e o status, se houver).
2. Ajuste ou crie o teste e veja falhar.
3. Altere o código.
4. Rode o script de rastreabilidade e a suíte completa.
Nunca altere um teste só para fazê-lo passar sem que a regra tenha mudado: se o teste falha, a regra ou o código está errado, e é preciso descobrir qual.

## 9. CI sugerido

```
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
bun run lint && bun run test
python scripts/check_rule_coverage.py --rules docs/BUSINESS_RULES.md --tests src-tauri/src src-tauri/tests src
```
