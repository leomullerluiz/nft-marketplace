import { describe, expect, it } from 'vitest';
import { api } from '@/services/api';
import { http } from '@/services/http';
import { loginAs, setToken } from '@/test/mock-auth';
import { activateScenario } from '../scenarios/runtime';

const profileInput = {
  displayName: 'Ana L.',
  username: 'ana',
  email: 'ana@kurio.dev',
  ensName: 'ana',
  walletNickname: 'Principal',
  version: 1,
};

describe('perfil', () => {
  it('lê e atualiza, normalizando o ENS; a versão cresce', async () => {
    await loginAs('ana');
    expect(await api.profile.get()).toMatchObject({
      displayName: 'Ana Lima',
      ensName: 'ana.kurio.eth',
      version: 1,
    });
    const updated = await api.profile.update(profileInput);
    expect(updated).toMatchObject({ displayName: 'Ana L.', ensName: 'ana.eth', version: 2 });
    expect(await api.profile.get()).toMatchObject({ displayName: 'Ana L.' });
  });

  it('versão antiga (outra aba) → 409 VERSION_CONFLICT', async () => {
    await loginAs('ana');
    await api.profile.update(profileInput);
    await expect(api.profile.update(profileInput)).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
  });

  it('usuário ou e-mail de outra pessoa → 409 no campo', async () => {
    await loginAs('ana');
    await expect(api.profile.update({ ...profileInput, username: 'bruno' })).rejects.toMatchObject({
      code: 'USERNAME_TAKEN',
      fieldErrors: { username: ['Este nome de usuário já está em uso'] },
    });
    await expect(
      api.profile.update({ ...profileInput, email: 'bruno@kurio.dev' }),
    ).rejects.toMatchObject({
      code: 'EMAIL_TAKEN',
    });
  });

  it('exige sessão', async () => {
    await expect(api.profile.get()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
  });

  it('avatar: remover; envio sem imagem válida → 422', async () => {
    await loginAs('ana');
    await expect(api.profile.removeAvatar()).resolves.toBeUndefined();
    const form = new FormData();
    form.append('outro', 'x');
    await expect(http.put('/me/avatar', form)).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { file: ['Selecione uma imagem'] },
    });
  });

  it('senha: atual errada → 422 no campo; certa → troca e derruba as outras sessões', async () => {
    const other = await loginAs('ana');
    const current = await loginAs('ana');
    await expect(
      api.profile.changePassword({ currentPassword: 'errada', newPassword: 'Nova@2027' }),
    ).rejects.toMatchObject({
      code: 'CURRENT_PASSWORD_INVALID',
      fieldErrors: { currentPassword: ['A senha atual está incorreta'] },
    });
    await api.profile.changePassword({ currentPassword: 'Kurio@2026', newPassword: 'Nova@2027' });
    await expect(api.auth.session()).resolves.toHaveProperty(
      'session.token',
      current.session.token,
    );
    setToken(other.session.token);
    await expect(api.auth.session()).rejects.toMatchObject({ code: 'SESSION_EXPIRED' });
    await expect(
      api.auth.login({ email: 'ana@kurio.dev', password: 'Nova@2027' }),
    ).resolves.toBeDefined();
    await expect(
      api.auth.login({ email: 'ana@kurio.dev', password: 'Kurio@2026' }),
    ).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
  });
});

describe('carteiras', () => {
  const metamask = {
    label: 'Principal',
    provider: 'metamask' as const,
    network: 'ethereum' as const,
    address: '0x1111111111111111111111111111111111111111',
  };

  it('ana tem as carteiras do Figma', async () => {
    await loginAs('ana');
    const wallets = await api.wallets.list();
    expect(wallets.primary).toMatchObject({
      label: 'Principal',
      provider: 'metamask',
      network: 'ethereum',
    });
    expect(wallets.secondary).toMatchObject({
      label: 'Reserva',
      ensName: 'nova.kurio.eth',
      network: 'polygon',
    });
  });

  it('bruno cadastra principal e secundária "igual à principal"', async () => {
    await loginAs('bruno');
    expect(await api.wallets.list()).toEqual({ primary: null, secondary: null });
    await expect(api.wallets.upsertSecondary({ sameAsPrimary: true })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
    const primary = await api.wallets.upsertPrimary(metamask);
    expect(primary).toMatchObject({ id: 'w-bruno-primary', slot: 'primary', sameAsPrimary: false });
    const secondary = await api.wallets.upsertSecondary({ sameAsPrimary: true });
    expect(secondary).toMatchObject({
      slot: 'secondary',
      sameAsPrimary: true,
      address: metamask.address,
    });

    // Mudar a principal atualiza a secundária espelhada.
    await api.wallets.upsertPrimary({
      ...metamask,
      address: '0x2222222222222222222222222222222222222222',
    });
    expect((await api.wallets.list()).secondary?.address).toBe(
      '0x2222222222222222222222222222222222222222',
    );

    await api.wallets.removeSecondary();
    expect((await api.wallets.list()).secondary).toBeNull();
  });

  it('secundária com o mesmo endereço da principal (sem marcar "igual") → 422', async () => {
    await loginAs('ana');
    const { primary } = await api.wallets.list();
    await expect(
      api.wallets.upsertSecondary({ ...metamask, address: primary!.address }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { address: [expect.any(String)] },
    });
  });

  it('validação do contrato no servidor (endereço por rede)', async () => {
    await loginAs('bruno');
    await expect(
      api.wallets.upsertPrimary({ ...metamask, address: '0x123' }),
    ).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      fieldErrors: { address: ['Informe um endereço 0x com 40 caracteres hexadecimais'] },
    });
  });

  it('conectar, rede não suportada, carteira inexistente e desconectar', async () => {
    await loginAs('ana');
    await expect(
      api.wallets.connect('w-ana-primary', { network: 'polygon' }),
    ).resolves.toMatchObject({
      walletId: 'w-ana-primary',
      network: 'polygon',
      status: 'connected',
    });
    await expect(api.wallets.connect('w-ana-primary', { network: 'solana' })).rejects.toMatchObject(
      {
        code: 'VALIDATION_ERROR',
      },
    );
    await expect(
      api.wallets.connect('w-nao-existe', { network: 'ethereum' }),
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
    await expect(api.wallets.disconnect('w-ana-primary')).resolves.toBeUndefined();
  });

  it('cenário wallet-refused: 409 WALLET_REJECTED', async () => {
    await loginAs('ana');
    activateScenario('wallet-refused');
    await expect(
      api.wallets.connect('w-ana-primary', { network: 'ethereum' }),
    ).rejects.toMatchObject({
      code: 'WALLET_REJECTED',
      status: 409,
    });
  });
});

describe('outros', () => {
  it('newsletter: 202; e-mail inválido → 422', async () => {
    await expect(api.newsletter.subscribe({ email: 'ana@kurio.dev' })).resolves.toBeUndefined();
    await expect(api.newsletter.subscribe({ email: 'x' })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
    });
  });

  it('rota inexistente na API → 404 ROUTE_NOT_FOUND', async () => {
    await expect(http.get('/nao-existe')).rejects.toMatchObject({
      code: 'ROUTE_NOT_FOUND',
      status: 404,
    });
  });

  it('corpo JSON inválido → 400', async () => {
    // Sem transformRequest o Axios "conserta" a string, serializando-a como JSON válido.
    await expect(
      http.post('/newsletter', '{quebrado', {
        headers: { 'Content-Type': 'application/json' },
        transformRequest: [(data) => data],
      }),
    ).rejects.toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('carrinho de visitante sem X-Cart-Token válido → 400', async () => {
    // fetch direto: o cliente da aplicação sempre envia um token válido.
    const response = await fetch(`${location.origin}/api/cart`, {
      headers: { 'X-Cart-Token': 'invalido' },
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: 'BAD_REQUEST' } });
  });

  it('cenário flaky: 503 duas vezes, depois responde', async () => {
    activateScenario('flaky');
    await expect(api.health.check()).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    await expect(api.health.check()).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE' });
    await expect(api.health.check()).resolves.toMatchObject({ status: 'ok', scenario: ['flaky'] });
  });
});
