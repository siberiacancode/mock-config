import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    graphql.mutation(/^Create(User|Account)$/, {
      data: { createUserAccount: { id: 1, emoji: '🎉' } }
    }),
    graphql.mutation(
      /^Create(User|Account)$/,
      { data: { createUserAccount: { id: 2, emoji: '🔥' } } },
      {
        match: {
          variables: {
            emoji: '🔥'
          }
        }
      }
    ),
    graphql.mutation(/^Delete(User|Account)$/, { data: { deleteUserAccount: { success: true } } }),
    graphql.mutation(
      /^Delete(User|Account)$/,
      { data: { deleteUserAccount: { success: false } } },
      {
        match: {
          variables: {
            id: 2
          }
        }
      }
    ),
    graphql.mutation(/^Change(User|Account)$/, {
      data: { changeUserAccount: { id: 1, emoji: '🎉' } }
    }),
    graphql.mutation(
      /^Change(User|Account)$/,
      { data: { changeUserAccount: { id: 2, emoji: '🔥' } } },
      {
        match: {
          variables: {
            id: 2,
            emoji: '🔥'
          }
        }
      }
    )
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
