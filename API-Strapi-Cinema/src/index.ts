import type { Core } from '@strapi/strapi';

export default {
  /**
   * An asynchronous register function that runs before
   * your application is initialized.
   *
   * This gives you an opportunity to extend code.
   */
  register(/* { strapi }: { strapi: Core.Strapi } */) {},

  /**
   * An asynchronous bootstrap function that runs before
   * your application gets started.
   *
   * This gives you an opportunity to set up your data model,
   * run jobs, or perform some special logic.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    // TP uniquement : accorde au rôle Public les droits CRUD sur movie et actor.
    // Ces droits servent aux REST et GraphQL sans token. À retirer en production.
    const publicRole = await strapi
      .query('plugin::users-permissions.role')
      .findOne({ where: { type: 'public' } });

    if (!publicRole) return;

    const actions = ['find', 'findOne', 'create', 'update', 'delete'];
    const contentTypes = ['api::movie.movie', 'api::actor.actor'];

    for (const uid of contentTypes) {
      for (const action of actions) {
        const actionName = `${uid}.${action}`;
        const existing = await strapi
          .query('plugin::users-permissions.permission')
          .findOne({ where: { action: actionName, role: publicRole.id } });

        if (!existing) {
          await strapi.query('plugin::users-permissions.permission').create({
            data: { action: actionName, role: publicRole.id },
          });
        }
      }
    }
  },
};
