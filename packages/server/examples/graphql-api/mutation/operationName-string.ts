import { graphql, mock, startMockServer } from 'mock-config-server';

export const mockServerConfig = mock({
  configs: [
    graphql.mutation('CreateUser', { data: { createUser: { id: 1, emoji: '🎉' } } }),
    graphql.mutation(
      'CreateUser',
      { data: { createUser: { id: 2, emoji: '🔥' } } },
      {
        match: {
          variables: {
            emoji: '🔥'
          }
        }
      }
    ),
    graphql.mutation('DeleteUser', { data: { deleteUser: { success: true } } }),
    graphql.mutation(
      'DeleteUser',
      { data: { deleteUser: { success: false } } },
      {
        match: {
          variables: {
            id: 2
          }
        }
      }
    ),
    graphql.mutation('ChangeUser', { data: { changeUser: { id: 1, emoji: '🎉' } } }),
    graphql.mutation(
      'ChangeUser',
      { data: { changeUser: { id: 2, emoji: '🔥' } } },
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

startMockServer(mockServerConfig);
