const Storage = (function () {
  const DB_NAME = 'svp-tool';
  const STORE = 'projects';

  function open() {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = function () {
        request.result.createObjectStore(STORE, { keyPath: 'id' });
      };

      request.onsuccess = function () {
        resolve(request.result);
      };

      request.onerror = function () {
        reject(request.error);
      };
    });
  }

  async function run(mode, action) {
    const db = await open();

    return new Promise(function (resolve, reject) {
      const store = db.transaction(STORE, mode).objectStore(STORE);
      const request = action(store);

      request.onsuccess = function () {
        resolve(request.result);
      };

      request.onerror = function () {
        reject(request.error);
      };
    });
  }

  return {
    save: function (project) {
      project.updatedAt = new Date().toISOString();
      return run('readwrite', function (store) {
        return store.put(project);
      });
    },

    list: function () {
      return run('readonly', function (store) {
        return store.getAll();
      });
    },

    get: function (id) {
      return run('readonly', function (store) {
        return store.get(id);
      });
    },

    remove: function (id) {
      return run('readwrite', function (store) {
        return store.delete(id);
      });
    }
  };
})();
